#!/usr/bin/env node
/**
 * How much of Railway's free $5 our server has used (lib/host-use.ts, /api/cron/host-use,
 * Dec 25, 2026). Railway stops the site when it is gone, so this has to be right.
 *
 *   node scripts/test-host-use.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

process.env.CRON_SECRET = 'secret'
const quiet = { console: { ...console, error() {} } }
const HOUR = 3_600_000, GB = 1e9
const NET = `Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo: 999999    10    0    0    0     0          0         0 888888    10    0    0    0     0       0          0
  eth0: 5000      20    0    0    0     0          0         0 2500000000    30    0    0    0     0       0          0
  eth1:70 1 0 0 0 0 0 0 500000000 1 0 0 0 0 0 0
`

const LINUX = { '/sys/fs/cgroup/memory.current': '180000000\n', '/sys/fs/cgroup/cpu.stat': 'usage_usec 7500000\nuser_usec 7000000\n', '/proc/net/dev': NET }
const load = (files = LINUX, more = {}, file = 'lib/host-use.ts') => loadWith(file, {
  'node:fs/promises': { readFile: async name => { if (name in files) return files[name]; throw new Error('no such file') } },
  ...more,
}, quiet)
const database = (rows = [], options) => fakeDb({ profiles: [{ id: 'admin', email: 'socialmatehq@gmail.com' }], usage_events: rows }, options)
const reading = (more = {}) => ({ machine: 'a', at: 10 * HOUR, up: 50_000, memory: 0.2 * GB, cpu: 100, sent: 0, ...more })
const near = (got, right, why) => assert.ok(Math.abs(got - right) < 1e-9, `${why ?? ''} got ${got}, not ${right}`)

test('it reads what Linux counts, and not what the machine sent to itself', async () => {
  const H = load()
  assert.equal(H.sentBytes(NET), 3_000_000_000)
  const now = await H.readMachine(5)
  assert.deepEqual([now.at, now.memory, now.cpu, now.sent], [5, 180_000_000, 7.5, 3_000_000_000])
  assert.ok(now.machine && now.up > 0)
  for (const missing of Object.keys(LINUX)) {
    const rest = Object.fromEntries(Object.entries(LINUX).filter(([name]) => name !== missing))
    assert.equal(await load(rest).readMachine(), null, `without ${missing}, as on Vercel`)
  }
})

test('an hour costs what Railway says it does', () => {
  const { dollarsBetween } = load()
  // 0.2 GB for an hour, 60 seconds of processor, 1 GB sent.
  const hour = 3600 * 0.2 * 0.00000386 + 60 * 0.00000772 + 0.05
  near(dollarsBetween(reading({ at: 9 * HOUR, cpu: 40 }), reading({ sent: GB })), hour)
  // The month's price on the same page: $10 a GB, $20 a processor.
  near(dollarsBetween(reading({ at: 0, cpu: 0 }), reading({ at: 720 * HOUR, memory: GB, cpu: 0 })), 2_592_000 * 0.00000386)
  assert.ok(Math.abs(2_592_000 * 0.00000386 - 10) < 0.01)
})

test('a new container starts its counters again, and no hour is lost or counted twice', () => {
  const { dollarsBetween } = load()
  const an = seconds => seconds * 0.2 * 0.00000386
  const used = (last, now) => dollarsBetween(last, reading({ cpu: 0, ...now }))
  near(used(null, { up: 120 }), an(120), 'the first reading ever: only its own two minutes')
  near(used(reading({ at: 9.5 * HOUR, machine: 'old' }), { up: 600 }), an(1800), 'the old one ran until it took over')
  near(used(reading({ at: 0, machine: 'old' }), { up: 600 }), an(600 + 3600), 'asleep for hours: that time was free')
  near(used(reading({ at: 9 * HOUR, cpu: 500 }), {}), an(3600), 'the same name with lower counters is a new one too')
  near(dollarsBetween(reading({ at: 9 * HOUR, machine: 'old', cpu: 500, sent: 9 * GB }), reading({ cpu: 10, sent: GB })), an(3600) + 10 * 0.00000772 + 0.05, 'its own counters, not the difference')
  near(used(reading({ at: 11 * HOUR, cpu: 0 }), {}), 0, 'a clock set back')
})

test('each hour is one row of the admin account, worked out from the last one', async () => {
  const H = load(), db = database()
  const at = n => async () => reading({ at: n * HOUR, cpu: n * 60, up: n * 3600 })
  await H.recordHostUse(db, at(1))
  db.tables.usage_events[0].created_at = '2026-12-25T10:05:00Z'
  const second = await H.recordHostUse(db, at(2))
  near(second, 3600 * 0.2 * 0.00000386 + 60 * 0.00000772)
  const rows = db.tables.usage_events
  assert.deepEqual(rows.map(r => [r.user_id, r.event_type]), [['admin', 'host_use'], ['admin', 'host_use']])
  assert.equal(rows[1].metadata.dollars, second)
  assert.equal(await H.recordHostUse(db, async () => null), null, 'nothing to read, as on Vercel')
  assert.equal(rows.length, 2)
  await assert.rejects(H.recordHostUse(database([], { fail: { 'insert usage_events': true } }), at(1)), /not kept/)
  await assert.rejects(H.recordHostUse(database([], { fail: { 'select usage_events': true } }), at(1)), /not read/)
})

test('the last 31 days are added up, and no reading is not a zero', async () => {
  const H = load(), now = new Date('2027-02-10T00:00:00Z')
  const row = (id, day, dollars, more = {}) => ({ id, user_id: 'admin', event_type: 'host_use', created_at: `${day}T00:05:00Z`, metadata: { dollars }, ...more })
  const db = database([row('1', '2027-01-05', 4), row('2', '2027-01-11', 0.5), row('3', '2027-02-09', 0.25), row('4', '2027-02-09', 9, { event_type: 'post' }), row('5', '2027-02-09', 9, { user_id: 'someone' })])
  near(await H.hostDollars(db, now), 0.75)
  assert.equal(await H.hostDollars(database(), now), null)
})

test('the hourly route refuses a stranger, and says when a row was not kept', async () => {
  const route = db => load(LINUX, { 'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } }, '@/lib/supabase-admin': { getSupabaseAdmin: () => db } }, 'app/api/cron/host-use/route.ts')
  const ask = (db, key) => route(db).GET({ headers: { get: () => key } })
  assert.equal((await ask(database(), 'Bearer nope')).status, 401)
  const kept = await ask(database(), 'Bearer secret')
  assert.equal(kept.status, 200)
  assert.ok(kept.body.dollars > 0)
  assert.equal((await ask(database([], { fail: { 'insert usage_events': true } }), 'Bearer secret')).status, 500)
})

test('the Costs page and its emails know about it on Railway, and nowhere else', async () => {
  const day = new Date().toISOString()
  const db = database([{ id: '1', user_id: 'admin', event_type: 'host_use', created_at: day, metadata: { dollars: 3.8 } }])
  db.storage = { listBuckets: async () => ({ data: [], error: null }) }
  const A = load(LINUX, { '@/lib/supabase-admin': { getSupabaseAdmin: () => db } }, 'lib/allowances.ts')
  const names = async () => (await A.readAllowances(db)).filter(a => a.id === 'server')
  assert.deepEqual(await names(), [])
  process.env.RAILWAY_PROJECT_ID = 'x'
  try {
    const [server] = await names()
    assert.deepEqual([server.used, server.limit, A.levelOf(server)], [3.8, 5, 75])
    assert.match(server.ends, /stops the whole site/)
    assert.equal(A.usedOf(server), '$3.80 of $5.00')
  } finally { delete process.env.RAILWAY_PROJECT_ID }
})
