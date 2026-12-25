#!/usr/bin/env node
/**
 * Tests for lib/job-heartbeat.ts: a daily job that emails only on a problem
 * leaves a row when it runs, and /admin says so when the row is late.
 *
 *   node scripts/test-job-heartbeat.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const mod = { exports: {} }
new Function('module', 'exports', 'require', ts.transpileModule(read('lib/job-heartbeat.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)(mod, mod.exports, require)
const { WATCHED_JOBS, isLate, lateJobs, lateJobsEmail, recordJobRan } = mod.exports

const job = { id: 'j', label: 'J', everyHours: 24, firstRun: '2026-12-23T10:15:00Z' }
const at = iso => Date.parse(iso)

test('a daily job is late once it misses its turn, not before', () => {
  assert.equal(isLate(job, '2026-12-25T10:15:40Z', at('2026-12-26T10:16:00Z')), false, 'due this minute')
  assert.equal(isLate(job, '2026-12-25T10:15:40Z', at('2026-12-26T13:15:00Z')), false, 'room for a slow start')
  assert.equal(isLate(job, '2026-12-25T10:15:40Z', at('2026-12-26T13:16:00Z')), true)
})

test('silence before the first run is expected, and after it is not', () => {
  assert.equal(isLate(job, null, at('2026-12-22T08:00:00Z')), false)
  assert.equal(isLate(job, null, at('2026-12-23T13:16:00Z')), true)
})

const db = answer => {
  const calls = []
  const q = new Proxy({}, { get: (_, k) => k === 'then'
    ? (ok, bad) => Promise.resolve(answer).then(ok, bad)
    : (...a) => { calls.push([k, ...a]); return q } })
  return { from: t => { calls.push(['from', t]); return q }, calls }
}

test('a run is recorded under the admin, and a refused write is loud', async () => {
  const ok = db({ error: null })
  await recordJobRan(ok, 'admin-id', 'daily-signup-check', { checked: 4 })
  assert.deepEqual(ok.calls, [['from', 'usage_events'], ['insert', { user_id: 'admin-id', event_type: 'job_ran', metadata: { job: 'daily-signup-check', checked: 4 } }]])
  await assert.rejects(recordJobRan(db({ error: { message: 'boom' } }), 'a', 'j'), /not written: boom/)
})

test('only late jobs are reported, and a failed read is not "all fine"', async () => {
  const now = at('2026-12-28T12:00:00Z')
  assert.deepEqual(await lateJobs(db({ data: [{ created_at: '2026-12-28T10:15:30Z' }], error: null }), now), [])
  assert.deepEqual(await lateJobs(db({ data: [{ created_at: '2026-12-26T10:15:30Z' }], error: null }), now), WATCHED_JOBS.map(j => ({ label: j.label, lastRan: '2026-12-26T10:15:30Z' })))
  await assert.rejects(lateJobs(db({ data: null, error: { message: 'boom' } }), now), /job heartbeats: boom/)
})

test('every watched job writes its heartbeat, and the admin shows a late one', () => {
  const files = { 'daily-signup-check': 'lib/inngest-signup-check.ts', 'partner-commission-check': 'lib/inngest-partner-check.ts' }
  assert.deepEqual(WATCHED_JOBS.map(j => j.id).sort(), Object.keys(files).sort())
  for (const { id, firstRun } of WATCHED_JOBS) {
    assert.match(read(files[id]), new RegExp(`recordJobRan\\([^)]*'${id}'`), id)
    // The watch reads at 13:30 UTC, so a job has to be due and past its grace before then.
    const [, minute, hour] = read(files[id]).match(/cron: '(\d+) (\d+) \* \* \*'/)
    assert.ok(firstRun.includes(`T${hour.padStart(2, '0')}:${minute.padStart(2, '0')}:`), `${id}: firstRun is not when it runs`)
    assert.ok(Number(hour) * 60 + Number(minute) + 180 <= 13 * 60 + 30, `${id}: runs too late in the day for the watch`)
  }
  assert.match(read('app/api/admin/signals/route.ts'), /lateJobs: late/)
  assert.match(read('components/admin/AdminShell.tsx'), /late > 0 \? \{ tone: 'bad'/)
  assert.match(read('app/admin/AdminHubClient.tsx'), /signals\?\.lateJobs \?\? \[\]/)
})

test('a missed run is emailed, and a normal day is not', () => {
  assert.equal(lateJobsEmail([], 'https://x.test'), null)
  const one = lateJobsEmail([{ label: 'Daily signup check', lastRan: '2026-12-22T10:15:03Z' }], 'https://x.test')
  assert.equal(one.subject, 'Daily signup check did not run')
  assert.match(one.html, /last ran Tue, 22 Dec 2026 10:15:03 GMT/)
  assert.match(lateJobsEmail([{ label: 'A', lastRan: null }, { label: 'B', lastRan: null }], '').subject, /^2 daily jobs/)
})

test('the watch runs outside Inngest, late enough to see the same day missed', () => {
  const route = read('app/api/cron/job-watch/route.ts')
  assert.doesNotMatch(route, /from '@\/lib\/inngest/)
  assert.ok(route.indexOf('status: 401') < route.indexOf('await lateJobs('), 'refuses strangers first')
  const cron = JSON.parse(read('vercel.json')).crons.find(c => c.path === '/api/cron/job-watch')
  const [minute, hour] = cron.schedule.split(' ').map(Number)
  // Yesterday's run was the last one: by the time the watch runs, today's is late.
  const watch = new Date(Date.UTC(2026, 11, 26, hour, minute)).getTime()
  for (const j of WATCHED_JOBS) {
    const due = new Date(j.firstRun)
    const yesterday = new Date(Date.UTC(2026, 11, 25, due.getUTCHours(), due.getUTCMinutes(), 40)).toISOString()
    assert.equal(isLate(j, yesterday, watch), true, `${j.id} missed today`)
    assert.equal(isLate(j, new Date(Date.parse(yesterday) + 86_400_000).toISOString(), watch), false, `${j.id} ran today`)
  }
})
