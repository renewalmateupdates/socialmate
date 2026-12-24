#!/usr/bin/env node
/**
 * A social account is on one SocialMate account at a time, on every platform,
 * and waits COOLING_DAYS after a disconnect before a different one can have it
 * (lib/platform-jail.ts, lib/disconnect-account.ts). No network, no database.
 *
 *   node scripts/test-one-social-account.mjs
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')

/** A small in-memory database with the calls these two files make. */
function fakeDb(tables, { fail = {} } = {}) {
  const from = table => {
    const where = []; let op = 'select', row = null, opts = {}
    const hit = r => where.every(([k, v, not]) => (r[k] === v) !== !!not)
    const run = () => {
      if (fail[`${op} ${table}`]) return { data: null, count: null, error: { message: 'boom' } }
      const rows = (tables[table] ??= [])
      if (op === 'delete') { tables[table] = rows.filter(r => !hit(r)); return { data: null, error: null } }
      if (op === 'upsert') {
        const keys = opts.onConflict.split(','), old = rows.find(r => keys.every(k => r[k] === row[k]))
        if (old) Object.assign(old, row); else rows.push({ ...row })
        return { data: null, error: null }
      }
      const found = rows.filter(hit)
      return { data: opts.head ? null : found, count: found.length, error: null }
    }
    const q = {
      select: (_c, o) => { opts = o ?? {}; return q }, delete: () => { op = 'delete'; return q },
      upsert: (r, o) => { op = 'upsert'; row = r; opts = o; return q },
      eq: (k, v) => { where.push([k, v]); return q }, neq: (k, v) => { where.push([k, v, true]); return q }, limit: () => q,
      maybeSingle: async () => { const r = run(); return r.error ? r : { data: r.data[0] ?? null, error: null } },
      then: (a, b) => Promise.resolve(run()).then(a, b),
    }
    return q
  }
  return { from }
}
function app(tables, options) {
  const db = fakeDb(tables, options), revoked = [], cache = {}
  const load = rel => {
    if (cache[rel]) return cache[rel]
    const { outputText } = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
    const mod = { exports: {} }; cache[rel] = mod.exports
    new Function('module', 'exports', 'require', 'console', outputText)(mod, mod.exports, id =>
      id === '@/lib/supabase-admin' ? { getSupabaseAdmin: () => db }
        : id === '@/lib/youtube-channel' ? { revokeGoogleToken: async t => { revoked.push(t); return true } }
        : id === '@/lib/tiktok-auth' ? { revokeTiktokAccess: async a => { revoked.push(`tiktok ${a.platform_user_id}`); return true } }
          : id.startsWith('@/lib/') ? load(`lib/${id.slice(6)}.ts`) : require(id), { ...console, warn() {}, error() {} })
    return (cache[rel] = mod.exports)
  }
  return { ...load('lib/platform-jail.ts'), ...load('lib/disconnect-account.ts'), db, revoked, tables }
}
const DAY = 86_400_000, ago = d => new Date(Date.now() - d * DAY).toISOString()
const conn = (user_id, platform, platform_user_id, extra) => ({ id: `${user_id}-${platform}-${platform_user_id}`, user_id, platform, platform_user_id, access_token: 'a', refresh_token: 'r', ...extra })
const PLATFORMS = ['twitter', 'tiktok', 'bluesky', 'mastodon', 'telegram', 'discord', 'linkedin', 'youtube', 'instagram', 'facebook', 'threads']

test('on every platform: held by one, refused to another, free after the wait', async () => {
  for (const p of PLATFORMS) {
    const a = app({ connected_accounts: [conn('ann', p, 'x1')], platform_account_registry: [] })
    assert.equal((await a.checkReconnect(p, 'x1', 'ben')).reason, 'already_connected', `${p}: no registry row, still held`)
    assert.equal((await a.checkReconnect(p, 'x1', 'ann')).allowed, true, `${p}: her own again`)
    assert.equal((await a.checkReconnect(p, 'x2', 'ben')).allowed, true, `${p}: a different account`)

    assert.deepEqual(await a.disconnectAccount(a.db, 'ann', `ann-${p}-x1`), { ok: true })
    assert.equal(a.tables.connected_accounts.length, 0)
    const wait = await a.checkReconnect(p, 'x1', 'ben')
    assert.equal(wait.reason, 'in_cooldown', p)
    assert.equal(Math.round((Date.parse(wait.until) - Date.now()) / DAY), a.COOLING_DAYS)
    assert.equal((await a.checkReconnect(p, 'x1', 'ann')).allowed, true, `${p}: the owner never waits`)

    a.tables.platform_account_registry[0].cooling_until = ago(1)
    assert.equal((await a.checkReconnect(p, 'x1', 'ben')).allowed, true, p)
    await a.markConnected(p, 'x1', 'ben'); a.tables.connected_accounts.push(conn('ben', p, 'x1'))
    assert.equal((await a.checkReconnect(p, 'x1', 'ann')).reason, 'already_connected', `${p}: it moved`)
  }
})

test('a row stuck on "active" after a disconnect waits from its last change, then lets go', async () => {
  const stuck = d => ({ platform: 'tiktok', platform_account_id: 't', connected_to_user: 'ann', status: 'active', cooling_until: null, updated_at: ago(d) })
  const recent = app({ connected_accounts: [], platform_account_registry: [stuck(5)] })
  const v = await recent.checkReconnect('tiktok', 't', 'ben')
  assert.equal(v.reason, 'in_cooldown')
  assert.equal(Math.round((Date.parse(v.until) - Date.now()) / DAY), recent.COOLING_DAYS - 5)
  assert.equal((await app({ connected_accounts: [], platform_account_registry: [stuck(60)] }).checkReconnect('tiktok', 't', 'ben')).allowed, true)
})

test('a check that could not be read lets the connect through', async () => {
  const tables = { connected_accounts: [], platform_account_registry: [] }
  assert.equal((await app(tables, { fail: { 'select platform_account_registry': true, 'select connected_accounts': true } }).checkReconnect('tiktok', 't', 'ben')).allowed, true)
})

test('disconnecting removes one account, only yours, and says when it failed', async () => {
  const rows = () => [conn('ann', 'tiktok', 't1'), conn('ann', 'tiktok', 't2'), conn('ben', 'tiktok', 't3')]
  const a = app({ connected_accounts: rows() })
  assert.deepEqual(await a.disconnectAccount(a.db, 'ann', 'ann-tiktok-t1'), { ok: true })
  assert.deepEqual(a.tables.connected_accounts.map(r => r.platform_user_id), ['t2', 't3'])
  assert.equal((await a.disconnectAccount(a.db, 'ann', 'ben-tiktok-t3')).status, 403)
  assert.equal(a.tables.connected_accounts.length, 2)
  assert.deepEqual(await a.disconnectAccount(a.db, 'ann', 'gone'), { ok: true })
  const broken = app({ connected_accounts: rows(), platform_account_registry: [] }, { fail: { 'delete connected_accounts': true } })
  assert.equal((await broken.disconnectAccount(broken.db, 'ann', 'ann-tiktok-t1')).status, 500)
  assert.equal(broken.tables.platform_account_registry.length, 0, 'no wait starts for an account still connected')
})

test('YouTube and TikTok access ends at the platform, unless another connection still uses the account', async () => {
  for (const [platform, ended] of [['youtube', 'r'], ['tiktok', 'tiktok c']]) {
    const id = `ann-${platform}-c`
    const one = app({ connected_accounts: [conn('ann', platform, 'c'), conn('ben', platform, 'd')] })
    await one.disconnectAccount(one.db, 'ann', id); assert.deepEqual(one.revoked, [ended], platform)
    const shared = app({ connected_accounts: [conn('ann', platform, 'c'), { ...conn('ann', platform, 'c'), id: 'client-workspace' }] })
    await shared.disconnectAccount(shared.db, 'ann', id); assert.deepEqual(shared.revoked, [], platform)
    const unsure = app({ connected_accounts: [conn('ann', platform, 'c')] }, { fail: { 'delete connected_accounts': true } })
    assert.equal((await unsure.disconnectAccount(unsure.db, 'ann', id)).ok, false)
    assert.deepEqual(unsure.revoked, [], `${platform}: still connected here, so it still works there`)
  }
  const other = app({ connected_accounts: [conn('ann', 'bluesky', 't')] })
  await other.disconnectAccount(other.db, 'ann', 'ann-bluesky-t'); assert.deepEqual(other.revoked, [])
})

test('every connect route asks first and records after, and disconnect has one door', () => {
  const routes = { twitter: 'accounts/twitter/callback', bluesky: 'accounts/bluesky/connect', mastodon: 'accounts/mastodon/callback', telegram: 'accounts/telegram/connect', discord: 'accounts/discord/bot-callback', linkedin: 'accounts/linkedin/callback', youtube: 'accounts/youtube/callback', instagram: 'accounts/instagram/callback', facebook: 'accounts/facebook/callback', threads: 'accounts/threads/callback', tiktok: 'tiktok/callback' }
  assert.deepEqual(Object.keys(routes).sort(), [...PLATFORMS].sort())
  for (const [p, dir] of Object.entries(routes)) {
    const src = read(`app/api/${dir}/route.ts`)
    const ask = src.indexOf(`checkReconnect('${p}'`), save = src.lastIndexOf('.insert('), mark = src.indexOf(`markConnected('${p}'`)
    assert.ok(ask > 0 && ask < save, `${p} asks before it saves`)
    assert.ok(mark > 0, `${p} records the connect`)
  }
  for (const d of readdirSync(join(root, 'app/api/accounts'))) assert.ok(!existsSync(join(root, 'app/api/accounts', d, 'disconnect')), `${d} has its own disconnect again`)
  assert.ok(!existsSync(join(root, 'app/api/tiktok/disconnect')))
  for (const p of ['app/accounts/page.tsx', 'app/tiktok/studio/TikTokStudioClient.tsx']) {
    const src = read(p)
    assert.match(src, /'\/api\/accounts\/disconnect'/, p)
    assert.match(src, /A different SocialMate account can't use it for \$\{COOLING_DAYS\} days/, `${p} says what a disconnect does first`)
    assert.doesNotMatch(src, /from\('connected_accounts'\)\.delete/, p)
  }
})
