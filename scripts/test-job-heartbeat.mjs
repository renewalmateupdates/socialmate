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
const { WATCHED_JOBS, isLate, lateJobs, recordJobRan } = mod.exports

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
  assert.deepEqual(await lateJobs(db({ data: [{ created_at: '2026-12-26T10:15:30Z' }], error: null }), now), [{ label: 'Daily signup check', lastRan: '2026-12-26T10:15:30Z' }])
  await assert.rejects(lateJobs(db({ data: null, error: { message: 'boom' } }), now), /job heartbeats: boom/)
})

test('every watched job writes its heartbeat, and the admin shows a late one', () => {
  assert.deepEqual(WATCHED_JOBS.map(j => j.id), ['daily-signup-check'])
  assert.match(read('lib/inngest-signup-check.ts'), /recordJobRan\([^)]*'daily-signup-check'/)
  assert.match(read('app/api/admin/signals/route.ts'), /lateJobs: late/)
  assert.match(read('components/admin/AdminShell.tsx'), /late > 0 \? \{ tone: 'bad'/)
  assert.match(read('app/admin/AdminHubClient.tsx'), /signals\?\.lateJobs \?\? \[\]/)
})
