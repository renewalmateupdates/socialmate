#!/usr/bin/env node
/**
 * What is left of each free allowance, and the word before one runs out
 * (lib/allowances.ts, lib/email-quota.ts, /api/cron/job-watch, Dec 25, 2026).
 *
 * Runs the real daily check against a made-up database, file store and mail service.
 *
 *   node scripts/test-allowances.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

process.env.CRON_SECRET = 'secret'
process.env.NEXT_PUBLIC_APP_URL = 'https://app.test'
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db.test'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service'

const read = rel => readFileSync(join(repoRoot, rel), 'utf8')
const quiet = { console: { ...console, log() {}, warn() {}, error() {} } }
const realFetch = globalThis.fetch
test.afterEach(() => { globalThis.fetch = realFetch })
const MB = 1024 * 1024
const ago = ms => new Date(Date.now() - ms).toISOString()
const HOUR = 3_600_000

/** A file store holding `sizes`, a path to its size in MB, answering one folder at a time as Supabase does. */
const store = sizes => ({
  listBuckets: async () => ({ data: [{ name: 'media' }], error: null }),
  from: () => ({
    list: async (folder, { limit, offset }) => {
      const under = Object.keys(sizes).filter(p => !folder || p.startsWith(`${folder}/`)).map(p => [p.slice(folder ? folder.length + 1 : 0), sizes[p]])
      const names = new Map(under.map(([p, size]) => [p.split('/')[0], p.includes('/') ? null : size]))
      return { data: [...names].map(([name, size]) => ({ name, id: size === null ? null : name, metadata: size === null ? null : { size: size * MB } })).slice(offset, offset + limit), error: null }
    },
  }),
})

function world({ files = {}, dbMb = 50, accounts = 400, events = [], posts = [], mailFails = false, fail, late = [], metricsFail = false } = {}) {
  const db = fakeDb({ profiles: [{ id: 'admin', email: 'socialmatehq@gmail.com' }], usage_events: events, posts }, { fail })
  db.storage = store(files)
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://db.test/customer/v1/privileged/metrics')
    assert.equal(init.headers.Authorization, `Basic ${Buffer.from('service_role:service').toString('base64')}`)
    if (metricsFail) return new Response('', { status: 503 })
    return new Response(`# HELP pg_database_size_mb\npg_database_size_mb{ref="x"} ${dbMb}\npg_database_size_bytes{datname="postgres"} 1\nauth_users_user_count{ref="x"} ${accounts}\n`)
  }
  const mails = []
  const stubs = {
    'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/job-heartbeat': { lateJobs: async () => late, lateJobsEmail: l => (l.length ? { subject: 'A job is late', html: '' } : null) },
    // On its own in test-money-check.mjs.
    '@/lib/money-check': { checkMoney: async () => ({}), moneyCheckEmail: () => null },
    '@/lib/stripe': { getStripe: () => null, stripe: { subscriptions: { list: async () => ({ has_more: false, data: [] }) } } },
    '@/lib/mail': { sendMailOrThrow: async m => { if (mailFails) throw new Error('refused'); mails.push(m) } },
  }
  const load = file => loadWith(file, stubs, quiet)
  const route = load('app/api/cron/job-watch/route.ts')
  return {
    db, mails, load,
    watch: (key = 'Bearer secret') => route.GET({ headers: { get: () => key } }),
    rows: type => db.tables.usage_events.filter(r => r.event_type === type),
  }
}
const quota = (day, month, when = ago(HOUR)) => ({ user_id: 'admin', event_type: 'email_quota', metadata: { day, month }, created_at: when })
const A = loadWith('lib/allowances.ts', { '@/lib/supabase-admin': {} }, quiet)
const at = (used, more = {}) => ({ id: 'x', name: 'X', used, limit: 100, unit: 'emails', renews: 'month', ends: '', from: '', ...more })

test('a level is reached at its number, not before', () => {
  for (const [used, level] of [[0, null], [49.9, null], [50, 50], [74, 50], [75, 75], [90, 90], [99, 90], [100, 100], [166, 100], [null, null]]) {
    assert.equal(A.levelOf(at(used)), level, String(used))
  }
})

test('each level is told once a month, and a daily one at 90% every day it happens', () => {
  const day = d => new Date(`2026-12-${d}T13:30:00Z`)
  const told = (a, level, d) => ({ id: a.id, level, period: A.periodOf(a, level, day(d)) })
  const month = at(80), daily = at(95, { renews: 'day' })
  assert.deepEqual(A.newlyReached([month], [], day('05')).map(r => r.level), [75])
  assert.deepEqual(A.newlyReached([month], [told(month, 75, '02')], day('05')), [])
  assert.deepEqual(A.newlyReached([month], [told(month, 90, '02')], day('05')), [], 'it was told about a higher one')
  assert.deepEqual(A.newlyReached([month], [told(month, 50, '02')], day('05')).map(r => r.level), [75])
  assert.deepEqual(A.newlyReached([month], [told(month, 75, '02')], new Date('2027-01-01T13:30:00Z')).map(r => r.level), [75], 'a new month')
  assert.deepEqual(A.newlyReached([daily], [told(daily, 90, '04')], day('05')).map(r => r.level), [90])
  assert.deepEqual(A.newlyReached([daily], [told(daily, 90, '05')], day('05')), [])
  const half = at(60, { renews: 'day' })
  assert.deepEqual(A.newlyReached([half], [told(half, 50, '04')], day('05')), [], 'the Sunday newsletter is not news every week')
})

test('X costs what X charges: a link is dear, a refusal is free', () => {
  const post = (content, id) => ({ content, platform_post_ids: id === undefined ? null : { twitter: id } })
  assert.equal(A.xDollars([post('Good morning', '1')]), 0.015)
  assert.equal(A.xDollars([post('Read https://example.com/a', '1')]), 0.2)
  assert.equal(A.xDollars([post('Free at socialmate.studio', '1')]), 0.2, 'X turns a bare address into a link')
  assert.equal(A.xDollars([post('Read https://example.com', undefined), post('Hi', 'error: no'), { content: 'Hi', platform_post_ids: { bluesky: '1' } }]), 0)
})

test('the emails left are read from Resend\u2019s own answer, whichever shape its headers have', () => {
  const Q = loadWith('lib/email-quota.ts', { '@/lib/supabase-admin': {} }, quiet)
  assert.deepEqual(Q.quotaIn({ headers: { 'x-resend-daily-quota': '66', 'x-resend-monthly-quota': '1102' } }), { day: 66, month: 1102 })
  assert.deepEqual(Q.quotaIn({ headers: new Headers({ 'x-resend-monthly-quota': '9' }) }), { day: null, month: 9 })
  for (const none of [undefined, null, {}, { headers: null }, { headers: { 'x-resend-daily-quota': 'soon' } }]) assert.equal(Q.quotaIn(none), null)
})

test('yesterday\u2019s count is not today\u2019s, and an evening that ran out is still seen the next morning', async () => {
  const load = events => {
    const db = fakeDb({ profiles: [{ id: 'admin', email: 'socialmatehq@gmail.com' }], usage_events: events })
    return [loadWith('lib/email-quota.ts', { '@/lib/supabase-admin': { getSupabaseAdmin: () => db } }, quiet), db]
  }
  const now = new Date('2026-12-26T13:30:00Z')
  const [Q, db] = load([quota(97, 1200, '2026-12-25T23:50:00Z'), quota(4, 1204, '2026-12-26T09:00:00Z'), quota(88, 900, '2026-12-20T09:00:00Z')])
  assert.deepEqual(await Q.emailsUsed(db, now), { day: 4, month: 1204, peak: 97 })
  const [Q2, db2] = load([quota(97, 2900, '2026-12-31T23:50:00Z')])
  assert.deepEqual(await Q2.emailsUsed(db2, new Date('2027-01-01T00:10:00Z')), { day: 0, month: 0, peak: 97 })
  const [Q3, db3] = load([])
  assert.equal(await Q3.emailsUsed(db3, now), null)
})

test('"your post is live" stops first, and a count that can not be read stops nothing', async () => {
  for (const [day, room] of [[79, true], [80, false], [100, false]]) {
    const w = world({ events: [quota(day, 500, new Date().toISOString())] })
    assert.equal(await w.load('lib/email-quota.ts').roomForNotices(w.db), room, String(day))
  }
  const blind = world({ fail: { 'select usage_events': true } })
  assert.equal(await blind.load('lib/email-quota.ts').roomForNotices(blind.db), true)
})

test('the daily check keeps the day\u2019s readings and says nothing on a quiet day', async () => {
  const w = world({ files: { 'u/a.mp4': 40, 'u/tiktok/b.mp4': 10, 'top.png': 1 }, events: [quota(12, 300)], posts: [{ id: 'p', content: 'Hi', platforms: ['twitter'], platform_post_ids: { twitter: '9' }, published_at: new Date().toISOString() }] })
  const res = await w.watch()
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.costs, [])
  assert.deepEqual(w.mails, [])
  const [kept] = w.rows('cost_reading')
  assert.equal(kept.user_id, 'admin')
  assert.deepEqual(kept.metadata, { 'emails-day': 12, 'emails-month': 300, files: 51, files_now: 51, database: 50, jobs: 0, youtube: 0, x: 0.02, accounts: 400 }, 'every folder is counted')
})

test('Supabase\u2019s month turns on the 26th, whatever ours does', () => {
  const month = d => Object.values(A.supabaseMonth(new Date(d))).map(t => new Date(t).toISOString().slice(0, 10))
  assert.deepEqual(month('2026-12-25T23:59:00Z'), ['2026-11-26', '2026-12-26'])
  assert.deepEqual(month('2026-12-26T00:00:00Z'), ['2026-12-26', '2027-01-26'])
  assert.deepEqual(month('2027-01-10T12:00:00Z'), ['2026-12-26', '2027-01-26'])
  assert.deepEqual(month('2027-03-01T12:00:00Z'), ['2027-02-26', '2027-03-26'])
})

test('stored files count as the month\u2019s average, with today\u2019s size for the days left', () => {
  const day = (d, size) => ({ created_at: `2026-12-${d}T00:00:00Z`, size }), start = Date.parse('2026-12-26T00:00:00Z')
  const at = days => new Date(start + days * 86_400_000), about = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`)
  about(A.averageOverMonth(700, [], at(3)), 700)
  about(A.averageOverMonth(1654, [day(26, 1654)], at(4)), 1654)
  about(A.averageOverMonth(955, [day(26, 1654)], at(4)), (4 * 1654 + 27 * 955) / 31)
  about(A.averageOverMonth(955, [day(26, 1654), day(28, 1200)], at(4)), (2 * 1654 + 2 * 1200 + 27 * 955) / 31)
  about(A.averageOverMonth(500, [{ created_at: '2026-12-25T13:30:00Z', size: 1000 }, day(28, 500)], at(4)), (2 * 1000 + 29 * 500) / 31)
  about(A.averageOverMonth(9999, [day(26, 100)], new Date(at(31).getTime() - 1)), 100)
})

test('clearing files early in the month is seen as the help it is', async () => {
  const events = [{ user_id: 'admin', event_type: 'cost_reading', metadata: { files: 1700 }, created_at: new Date(A.supabaseMonth(new Date()).start).toISOString() }]
  const w = world({ files: { 'u/a.mp4': 900 }, events })
  const [files] = (await w.load('lib/allowances.ts').readAllowances(w.db)).filter(a => a.id === 'files')
  assert.equal(files.now, 900)
  assert.ok(files.used > 900 && files.used < 1700, String(files.used))
  assert.match(files.from, /900 MB are there today/)
  const blind = world({ files: { 'u/a.mp4': 900 }, fail: { 'select usage_events': true } })
  assert.equal((await blind.load('lib/allowances.ts').readAllowances(blind.db)).find(a => a.id === 'files').used, null, 'no number rather than a wrong one')
})

test('one past its level is told in one email, once', async () => {
  const w = world({ files: { 'u/a.mp4': 800 }, dbMb: 460 })
  assert.deepEqual((await w.watch()).body.costs, ['files 75', 'database 90'])
  assert.equal(w.mails.length, 1)
  assert.equal(w.mails[0].to, 'socialmatehq@gmail.com')
  assert.equal(w.mails[0].subject, 'Database: 92% used, and 1 more')
  assert.match(w.mails[0].html, /Stored files, the month.s average: 78%<\/strong> \(800 of 1,024 MB\)/)
  assert.match(w.mails[0].html, /https:\/\/app\.test\/admin\/costs/)
  assert.deepEqual((await w.watch()).body.costs, [])
  assert.equal(w.mails.length, 1, 'the second day adds nothing')
})

test('an email that did not go is tried again the next day', async () => {
  const w = world({ files: { 'u/a.mp4': 800 }, mailFails: true })
  assert.equal((await w.watch()).status, 500)
  assert.deepEqual(w.rows('cost_alert'), [])
})

test('one reading that fails hides neither the others nor the late jobs', async () => {
  const w = world({ files: { 'u/a.mp4': 800 }, metricsFail: true, late: [{ label: 'Signup check' }] })
  const res = await w.watch()
  assert.deepEqual(res.body.costs, ['files 75'])
  assert.equal(w.rows('cost_reading')[0].metadata.database, null)
  assert.deepEqual(w.mails.map(m => m.subject), ['Stored files, the month\u2019s average: 78% used', 'A job is late'])
  const broken = world({ fail: { 'insert usage_events': true }, late: [{ label: 'Signup check' }] })
  assert.equal((await broken.watch()).status, 500, 'red in the logs')
  assert.deepEqual(broken.mails.map(m => m.subject), ['A job is late'])
})

test('strangers can not start the check', async () => {
  const w = world()
  assert.equal((await w.watch('Bearer nope')).status, 401)
  assert.deepEqual(w.rows('cost_reading'), [])
})

test('about one job run in 25 leaves a mark, and a mark that fails holds no job up', async () => {
  const w = world()
  const { sampleJobRun } = w.load('lib/allowances.ts')
  await sampleJobRun(0.0399)
  await sampleJobRun(0.04)
  await sampleJobRun(0.9)
  assert.equal(w.rows('job_run_sample').length, 1)
  await world({ fail: { 'insert usage_events': true } }).load('lib/allowances.ts').sampleJobRun(0)
  const route = read('app/api/inngest/route.ts')
  assert.match(route, /export const POST[^]*after\(\(\) => sampleJobRun\(\)\)\s*return handlers\.POST\(\.\.\.args\)/, 'after the answer, so no run waits for it')
  assert.match(route, /export const \{ GET, PUT \} = handlers/)
})

test('every email this app sends is counted', () => {
  const walk = dir => readdirSync(join(repoRoot, dir)).flatMap(n => (statSync(join(repoRoot, dir, n)).isDirectory() ? walk(`${dir}/${n}`) : [`${dir}/${n}`]))
  const mail = read('lib/mail.ts')
  assert.equal(mail.match(/noteEmailQuota\(result\)/g)?.length, 2, 'sendMail and logIfRejected both keep the count')
  for (const f of [...walk('app'), ...walk('lib')].filter(f => /\.tsx?$/.test(f) && f !== 'lib/mail.ts')) {
    const code = read(f)
    for (const m of code.matchAll(/\.(?:emails|batch)\.send\(/g)) {
      assert.match(code.slice(Math.max(0, m.index - 160), m.index), /logIfRejected\(/, `${f}: a send outside logIfRejected is not counted`)
    }
  }
})
