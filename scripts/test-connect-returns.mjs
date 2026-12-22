#!/usr/bin/env node
/**
 * What happens when someone comes back from a platform's sign-in: TikTok's
 * callback run end to end, and the note left behind when they press Back.
 *
 * Dec 22, 2026: TikTok refuses a spent code with HTTP 200 and an error in the
 * body. The callback read that as a success, so a second hit on it (phones do
 * this) told people who had just connected that they were over their plan.
 *
 *   node scripts/test-connect-returns.mjs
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

function load(rel, stubs = {}, globals = {}) {
  const { outputText } = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  const localRequire = id => {
    if (stubs[id]) return stubs[id]
    if (id.startsWith('@/lib/')) return load(`lib/${id.slice('@/lib/'.length)}.ts`, stubs, globals)
    return require(id)
  }
  const names = Object.keys(globals)
  new Function('module', 'exports', 'require', ...names, outputText)(mod, mod.exports, localRequire, ...names.map(n => globals[n]))
  return mod.exports
}

const { NextRequest, NextResponse } = require('next/server')
process.env.NEXT_PUBLIC_APP_URL = 'https://socialmate.studio'

const SPENT = { error: 'invalid_grant', error_description: 'Authorization code is expired.', log_id: 'x' }
const GOOD = { access_token: 'a', refresh_token: 'r', expires_in: 86400, open_id: 'tt-1', scope: 's' }

/** Runs the callback. `rows` is connected_accounts; `savedAfter` adds the row on that lookup, as a hit running alongside would. */
async function callback({ query = 'code=c&state=s1', cookie = 's1', user = { id: 'u1' }, token = GOOD, rows = [], savedAfter = null, slot = { allowed: true }, updateError = null }) {
  const events = [], writes = [], later = []
  let lookups = 0
  const table = name => {
    const filters = {}
    let op = 'select', payload
    const q = {
      select: () => q, order: () => q, limit: () => q,
      eq: (c, v) => { filters[c] = v; return q },
      insert: p => { op = 'insert'; payload = p; return q },
      update: p => { op = 'update'; payload = p; return q },
      then: (ok, bad) => {
        if (name === 'usage_events') { events.push(payload); return Promise.resolve({ error: null }).then(ok, bad) }
        if (op !== 'select') { writes.push([op, payload]); return Promise.resolve({ error: op === 'update' ? updateError : null }).then(ok, bad) }
        lookups++
        if (savedAfter && lookups >= savedAfter) rows = [{ id: 'row', platform_user_id: 'tt-1', updated_at: new Date().toISOString() }]
        const data = rows.filter(r => filters.platform_user_id === undefined || r.platform_user_id === filters.platform_user_id)
        return Promise.resolve({ data, error: null }).then(ok, bad)
      },
    }
    return q
  }
  const jar = new Map(cookie ? [['tiktok_oauth_state', cookie]] : [])
  const route = load('app/api/tiktok/callback/route.ts', {
    'next/server': { NextRequest, NextResponse, after: fn => later.push(fn) },
    'next/headers': { cookies: async () => ({ get: k => jar.has(k) ? { value: jar.get(k) } : undefined, getAll: () => [], set: () => {}, delete: k => jar.delete(k) }) },
    '@supabase/ssr': { createServerClient: () => ({}) },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => ({ from: table }) },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/platform-jail': { checkReconnect: async () => ({ allowed: true }), markConnected: async () => {} },
    '@/lib/account-limits': { checkAccountSlot: async () => slot },
    '@/lib/pending-workspace': { pendingWorkspaceFor: async () => null },
  }, {
    fetch: async url => String(url).includes('/oauth/token/')
      ? new Response(JSON.stringify(token), { status: 200 })
      : new Response(JSON.stringify({ data: { user: { display_name: 'N' } } }), { status: 200 }),
    setTimeout: fn => { fn() },
    console: { ...console, warn: () => {}, error: () => {} },
  })
  const res = await route.GET(new NextRequest(`https://socialmate.studio/api/tiktok/callback?${query}`))
  for (const fn of later) await fn()
  return { to: res.headers.get('location').replace('https://socialmate.studio', ''), result: events.map(e => e.metadata.result), events, writes }
}

test('a first connect saves the account and is recorded once', async () => {
  const r = await callback({})
  assert.equal(r.to, '/accounts?success=tiktok_connected')
  assert.deepEqual(r.writes.map(w => w[0]), ['insert'])
  assert.deepEqual(r.events, [{ user_id: 'u1', event_type: 'funnel_connect_returned', metadata: { platform: 'tiktok', result: 'connected' } }])
})

test('a spent code from someone who just connected is a success, not a plan limit', async () => {
  const slot = { allowed: false, limit: 1, plan: 'free' }
  const fresh = [{ id: 'row', platform_user_id: 'tt-1', updated_at: new Date().toISOString() }]
  const r = await callback({ token: SPENT, rows: fresh, slot })
  assert.equal(r.to, '/accounts?success=tiktok_connected')
  assert.deepEqual(r.result, ['repeat'])
  assert.deepEqual(r.writes, [], 'nothing is linked from a refused code')
  // The other hit is still saving: look again before calling it a failure.
  const racing = await callback({ token: SPENT, savedAfter: 3, slot })
  assert.equal(racing.to, '/accounts?success=tiktok_connected')
})

test('a refused code with nothing connected is still a failure', async () => {
  const r = await callback({ token: SPENT })
  assert.equal(r.to, '/accounts?error=tiktok_token_failed')
  assert.deepEqual(r.result, ['token_failed'])
  assert.deepEqual(r.writes, [])
  const old = await callback({ token: SPENT, rows: [{ id: 'row', platform_user_id: 'tt-1', updated_at: '2026-10-01T00:00:00Z' }] })
  assert.equal(old.to, '/accounts?error=tiktok_token_failed', 'an account from months ago does not hide it')
})

test('a real second TikTok account still meets the plan limit', async () => {
  const r = await callback({ token: { ...GOOD, open_id: 'tt-2' }, rows: [{ id: 'row', platform_user_id: 'tt-1', updated_at: new Date().toISOString() }], slot: { allowed: false, limit: 1, plan: 'free' } })
  assert.equal(r.to, '/accounts?error=tiktok_plan_limit&limit=1&plan=free')
  assert.deepEqual(r.result, ['plan_limit'])
})

test('a reconnect that could not be saved says so', async () => {
  const rows = [{ id: 'row', platform_user_id: 'tt-1', updated_at: '2026-10-01T00:00:00Z' }]
  assert.equal((await callback({ rows })).to, '/accounts?success=tiktok_connected')
  assert.equal((await callback({ rows, updateError: { message: 'boom' } })).to, '/accounts?error=tiktok_db_error')
})

test('saying no, a spent state and a signed-out browser each say what happened', async () => {
  assert.deepEqual((({ to, result }) => [to, result])(await callback({ query: 'error=access_denied&state=s1' })), ['/accounts?error=tiktok_denied', ['denied']])
  assert.deepEqual((({ to, result }) => [to, result])(await callback({ cookie: null })), ['/accounts?error=tiktok_state_missing', ['state_missing']])
  const out = await callback({ user: null })
  assert.equal(out.to, '/login?redirect=/accounts&link=connect-elsewhere')
  assert.deepEqual([out.events, out.writes], [[], []])
  assert.match(read('app/login/page.tsx'), /'connect-elsewhere': \{/)
})

test('the return event is one the app knows', () => {
  assert.ok(load('lib/analytics.ts', { '@/lib/device-class': {} }).FUNNEL_EVENTS.includes('connect_returned'))
})

// ── pressing Back on the platform's page ────────────────────────────────────

const left = load('lib/connect-left.ts')
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k) } }

test('leaving is remembered once, in this tab, for half an hour', () => {
  const s = memory()
  assert.equal(left.takeConnectLeft(() => s, 0), null)
  left.noteConnectLeft('tiktok', () => s, 1000)
  assert.equal(left.takeConnectLeft(() => s, 2000), 'tiktok')
  assert.equal(left.takeConnectLeft(() => s, 2000), null, 'a reload says nothing')
  left.noteConnectLeft('tiktok', () => s, 0)
  assert.equal(left.takeConnectLeft(() => s, left.CONNECT_LEFT_MAX_AGE_MS + 1), null)
  s.setItem('sm_connect_left', '{"platform":"<b>","at":0}')
  assert.equal(left.takeConnectLeft(() => s, 1), null)
  const refused = () => { throw new Error('storage refused') }
  left.noteConnectLeft('tiktok', refused)
  assert.equal(left.takeConnectLeft(refused), null)
})

test('both pages note the trip before leaving and read it on arrival', () => {
  const setup = read('app/onboarding/OnboardingClient.tsx')
  assert.ok(setup.indexOf('noteConnectLeft(platformData.id)') < setup.indexOf('window.location.assign(href)'))
  const accounts = read('app/accounts/page.tsx')
  assert.match(accounts, /noteConnectLeft\('tiktok'\); window\.location\.href = '\/api\/tiktok\/auth'/)
  // Read before the TikTok success leaves the page, or the next visit reports a failure.
  assert.ok(accounts.indexOf('const left = takeConnectLeft()') < accounts.indexOf("router.replace('/tiktok/studio?connected=1')"))
  assert.equal(load('lib/connect-errors.ts').connectErrorMessage('tiktok_came_back'), "TikTok didn't finish connecting.")
})
