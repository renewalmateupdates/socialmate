#!/usr/bin/env node
/**
 * Keeping a TikTok sign-in alive, and ending it (lib/tiktok-auth.ts, Dec 24, 2026).
 *
 *   node scripts/test-tiktok-sign-in.mjs
 *
 * TikTok replaces the refresh key at every renewal and the old one stops
 * working at once. So two sends renewing together, or a save that failed, told
 * people with a healthy account to reconnect.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const MINUTE = 60_000
const at = ms => new Date(Date.now() + ms).toISOString()
const account = (over = {}) => ({ id: 'c1', user_id: 'ann', platform: 'tiktok', platform_user_id: 'open1', workspace_id: null, access_token: 'old', refresh_token: 'key1', expires_at: at(-MINUTE), created_at: at(0), ...over })
const reply = (status, body) => ({ status, ok: status < 400, json: async () => body, text: async () => (body ? JSON.stringify(body) : '') })

/** TikTok as its docs describe it: a refresh key works once, and the answer carries the next one. */
function tiktok({ key = 'key1', expires_in = 86_400 } = {}) {
  const state = { key, n: 1, asked: [], revoked: [], down: 0 }
  state.fetch = async (url, init) => {
    const form = Object.fromEntries(init.body)
    state.asked.push(form)
    assert.ok(init.signal, 'every call has a time limit')
    if (state.down > 0) { state.down--; throw new Error('timed out') }
    if (url.endsWith('/revoke/')) { state.revoked.push(form.token); return reply(200, null) }
    if (form.refresh_token !== state.key) return reply(200, { error: 'invalid_grant', error_description: 'Refresh token is invalid or expired.' })
    state.key = `key${++state.n}`
    return reply(200, { access_token: `new${state.n}`, refresh_token: state.key, ...(expires_in ? { expires_in } : {}) })
  }
  return state
}
const load = (db, tt) => loadWith('lib/tiktok-auth.ts', { '@/lib/supabase-admin': { getSupabaseAdmin: () => db } }, {
  fetch: tt.fetch, setTimeout: (fn, ms) => setTimeout(fn, Math.min(ms, 5)), console: { ...console, warn() {}, error() {} },
})

test('a sign-in that is still good is used as it is', async () => {
  const tt = tiktok(), db = fakeDb({ connected_accounts: [account({ expires_at: at(60 * MINUTE) })] })
  assert.deepEqual(await load(db, tt).getValidAccessToken('ann'), { ok: true, token: 'old', openId: 'open1' })
  assert.equal(tt.asked.length, 0)
})

test('an old one is renewed, and the next refresh key is kept', async () => {
  for (const expires_at of [at(-MINUTE), at(2 * MINUTE), null]) {
    const tt = tiktok(), db = fakeDb({ connected_accounts: [account({ expires_at })] })
    assert.equal((await load(db, tt).getValidAccessToken('ann')).token, 'new2')
    assert.equal(db.tables.connected_accounts[0].refresh_token, 'key2')
    assert.ok(Date.parse(db.tables.connected_accounts[0].expires_at) - Date.now() > 23 * 60 * MINUTE)
  }
})

test('two sends at once: both go out, and TikTok renews once', async () => {
  const tt = tiktok(), db = fakeDb({ connected_accounts: [account()] }), { getValidAccessToken } = load(db, tt)
  const [a, b] = await Promise.all([getValidAccessToken('ann'), getValidAccessToken('ann')])
  assert.deepEqual([a.token, b.token], ['new2', 'new2'])
  assert.equal(tt.n, 2)
})

test('a refusal means reconnect; no answer means try later, and neither hands back the old token', async () => {
  const dead = tiktok({ key: 'something-else' })
  assert.equal((await load(fakeDb({ connected_accounts: [account()] }), dead).getValidAccessToken('ann')).reason, 'reconnect_required')
  assert.equal(dead.asked.length, 1, 'a refusal is not asked again')

  const down = tiktok(); down.down = 99
  const later = await load(fakeDb({ connected_accounts: [account()] }), down).getValidAccessToken('ann')
  assert.equal(later.reason, 'unreachable')
  assert.match(later.message, /nothing was sent/)

  const blip = tiktok(); blip.down = 1
  assert.equal((await load(fakeDb({ connected_accounts: [account()] }), blip).getValidAccessToken('ann')).token, 'new2')
  assert.equal((await load(fakeDb({ connected_accounts: [account({ refresh_token: null })] }), tiktok()).getValidAccessToken('ann')).reason, 'reconnect_required')
})

test('a save that fails once is tried again, so the new key is not lost', async () => {
  const tt = tiktok(), fail = { 'update connected_accounts': true }, db = fakeDb({ connected_accounts: [account()] }, { fail })
  const { getValidAccessToken } = load(db, tt)
  const from = db.from
  let updates = 0
  db.from = table => { const q = from(table), update = q.update; q.update = row => { if (++updates === 2) delete fail['update connected_accounts']; return update(row) }; return q }
  assert.equal((await getValidAccessToken('ann')).token, 'new2')
  assert.equal(updates, 2)
  assert.equal(db.tables.connected_accounts[0].refresh_token, 'key2')
})

test('an answer that leaves out how long it lasts is trusted for two hours at most', async () => {
  const db = fakeDb({ connected_accounts: [account()] })
  await load(db, tiktok({ expires_in: null })).getValidAccessToken('ann')
  assert.ok(Date.parse(db.tables.connected_accounts[0].expires_at) - Date.now() <= 2 * 60 * MINUTE)
})

test('ending access uses a live token, renewing an old one first', async () => {
  const live = tiktok()
  assert.equal(await load(fakeDb(), live).revokeTiktokAccess(account({ expires_at: at(60 * MINUTE) })), true)
  assert.deepEqual(live.revoked, ['old'])
  const old = tiktok()
  assert.equal(await load(fakeDb(), old).revokeTiktokAccess(account()), true)
  assert.deepEqual(old.revoked, ['new2'])
  const gone = tiktok({ key: 'something-else' })
  assert.equal(await load(fakeDb(), gone).revokeTiktokAccess(account()), true, 'already ended')
  const down = tiktok(); down.down = 99
  assert.equal(await load(fakeDb(), down).revokeTiktokAccess(account()), false)
  assert.equal(down.asked.length, 1, 'someone is waiting on this, so one try')
})
