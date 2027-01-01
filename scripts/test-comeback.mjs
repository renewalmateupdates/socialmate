// The "it's been a week" emails go only to people who really stayed away (lib/comeback.ts).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { loadTs, repoRoot } from './lib/load-ts.mjs'

const { COMEBACK_DAYS, daysSince, onlyStillAway, stayedAway } = loadTs(join(repoRoot, 'lib/comeback.ts'))
const signedIn = '2026-12-25T06:22:15.710Z'

/** Answers the one query, and keeps what it was asked. */
function fakeDb(rows, error = null) {
  const asked = []
  const query = {
    select: () => query, order: () => query,
    in: (_, ids) => { asked.push({ ids }); return query },
    gte: (_, since) => { asked.at(-1).since = since; return query },
    or: filter => { asked.at(-1).filter = filter; return query },
    range: async (from, to) => {
      const { ids, since } = asked.at(-1)
      return error ? { data: null, error } : { data: rows.filter(r => ids.includes(r.user_id) && r.created_at >= since).slice(from, to + 1), error: null }
    },
  }
  return { asked, from: table => { assert.equal(table, 'usage_events'); return query } }
}

test('the first day is the visit itself, anything later is coming back', () => {
  assert.equal(stayedAway(signedIn, []), true)
  assert.equal(stayedAway(signedIn, ['2026-12-25T06:40:00Z', '2026-12-26T06:00:00Z']), true)
  assert.equal(stayedAway(signedIn, ['2026-12-25T06:40:00Z', '2026-12-29T05:54:00Z']), false)
})

test('only the one who came back is left out', async () => {
  const people = ['away', 'back', 'silent'].map(id => ({ id, signedIn, email: `${id}@example.com` }))
  const db = fakeDb([
    { user_id: 'away', created_at: '2026-12-25T06:50:00Z' },
    { user_id: 'back', created_at: '2026-12-25T06:50:00Z' },
    { user_id: 'back', created_at: '2026-12-29T05:54:00Z' },
  ])
  assert.deepEqual((await onlyStillAway(db, people)).map(p => p.id), ['away', 'silent'])
})

test('a return on the second thousand of rows is still seen, and so is the 101st person', async () => {
  const many = Array.from({ length: 1000 }, () => ({ user_id: 'p0', created_at: '2026-12-25T07:00:00Z' }))
  const people = Array.from({ length: 101 }, (_, i) => ({ id: `p${i}`, signedIn }))
  const left = await onlyStillAway(fakeDb([...many, { user_id: 'p0', created_at: '2026-12-30T00:00:00Z' }, { user_id: 'p100', created_at: '2026-12-30T00:00:00Z' }]), people)
  assert.equal(left.length, 99)
})

test('a failed read mails nobody', async () => {
  await assert.rejects(onlyStillAway(fakeDb([], { message: 'down' }), [{ id: 'a', signedIn }]), /down/)
})

test('our own notes about a person are not asked for', async () => {
  const db = fakeDb([])
  await onlyStillAway(db, [{ id: 'a', signedIn }])
  assert.equal(db.asked[0].filter, 'event_type.like.funnel_%,event_type.in.(mcp_call,live_clip)')
  // The names are the ones those two features really write.
  assert.match(readFileSync(join(repoRoot, 'app/api/clips/twitch/capture/route.ts'), 'utf8'), /EVENT = 'live_clip'/)
  assert.match(readFileSync(join(repoRoot, 'lib/mcp/core.ts'), 'utf8'), /MCP_USAGE_EVENT = 'mcp_call'/)
})

test('the job sends on days 7, 14 and 30 and only through this check', () => {
  assert.deepEqual(COMEBACK_DAYS, [7, 14, 30])
  assert.equal(daysSince(signedIn, Date.parse('2027-01-01T14:00:00Z')), 7)
  const src = readFileSync(join(repoRoot, 'lib/inngest.ts'), 'utf8')
  const job = src.slice(src.indexOf('export const comebackEmails'), src.indexOf('export const irisAutoDispatch'))
  assert.match(job, /return onlyStillAway\(db, due\)/)
  assert.match(job, /COMEBACK_DAYS\.includes\(u\.daysSince\)/)
})
