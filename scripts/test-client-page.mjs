#!/usr/bin/env node
/**
 * A client's own page: connecting accounts and approving posts with no
 * SocialMate account (lib/client-link.ts, lib/client-connect.ts, lib/approvals.ts).
 * Runs the real routes against a made-up database.
 *
 *   node scripts/test-client-page.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const read = p => readFileSync(join(repoRoot, p), 'utf8')
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const ANN = { id: id(1), email: 'ann@example.com' }, BEN = { id: id(2), email: 'ben@example.com' }
const WS = id(10), OTHER = id(11), BENS = id(12), HOME = id(13), TOKEN = id(20), SITE = 'http://site'
process.env.NEXT_PUBLIC_APP_URL = SITE

const world = (link = {}, more = {}) => fakeDb({
  workspaces: [
    { id: WS, owner_id: ANN.id, is_personal: false, name: 'Acme', client_name: 'Acme Co' },
    { id: OTHER, owner_id: ANN.id, is_personal: false, name: 'Beta', client_name: 'Beta Co' },
    { id: HOME, owner_id: ANN.id, is_personal: true, name: 'Personal' },
    { id: BENS, owner_id: BEN.id, is_personal: false, name: 'Ben', client_name: 'Ben Co' },
  ],
  usage_events: link ? [{ id: TOKEN, user_id: ANN.id, event_type: 'client_link', created_at: '2027-01-01', metadata: { workspace_id: WS, from: 'Ann Studio', approvals: true, ...link } }] : [],
  team_members: [], connected_accounts: [], platform_account_registry: [], notifications: [], workspace_activity: [], posts: [], ...more,
})
const post = (n, over = {}) => ({
  id: id(n), user_id: ANN.id, workspace_id: WS, content: `Post ${n}`, platforms: ['linkedin'], media_urls: null, status: 'pending_approval',
  approval_status: 'pending', scheduled_at: '2099-01-01T09:00:00Z', metadata: { client_review: 'waiting', accounts: { linkedin: { id: 'a', who: null } } }, ...over,
})

/** Loads files with everything outside them made up. `jar` is the browser's cookies. */
function app(db, { user = null, plan = 'agency', jar = {} } = {}) {
  const sent = [], set = []
  const json = (body, init) => ({ status: init?.status ?? 200, body, cookies: { set: (name, value, o) => set.push({ name, value, ...o }) } })
  const store = { get: n => (jar[n] === undefined ? undefined : { value: jar[n] }), getAll: () => [], set: (n, v) => { jar[n] = v }, delete: n => { delete jar[n] } }
  const mocks = {
    'next/server': { NextResponse: { json, redirect: u => ({ status: 307, to: String(u).replace(SITE, '') }) }, after: f => f() },
    'next/headers': { cookies: async () => store },
    '@supabase/ssr': { createServerClient: () => db },
    '@supabase/supabase-js': { createClient: () => db },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/request-supabase': { supabaseForRequest: async () => ({ supabase: db, bearer: null }) },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/plan': { resolveWorkspacePlan: async () => plan, PLAN_ACCOUNTS_PER_PLATFORM: { free: 1, pro: 5, agency: 10 } },
    '@/lib/inngest': { inngest: { send: async e => { sent.push(e) } } },
  }
  const load = f => loadWith(f, mocks, { console: { ...console, warn() {}, error() {}, log() {} }, fetch: (...a) => globalThis.fetch(...a) })
  const ask = (path, body, type = 'application/json') => ({ url: SITE + path, nextUrl: new URL(SITE + path), method: body === undefined ? 'GET' : 'POST', headers: new Headers(type ? { 'content-type': type } : {}), json: async () => body })
  return { load, ask, sent, set, jar, db }
}
const withToken = token => ({ params: Promise.resolve({ token }) })

// ── The link ────────────────────────────────────────────────────────────────

test('a link opens only its own workspace, and only while that is still its maker\'s client workspace', async () => {
  const find = async (db, token = TOKEN) => app(db).load('lib/client-link.ts').findClientLink(db, token)
  const good = await find(world())
  assert.deepEqual([good.workspaceId, good.ownerId, good.clientName, good.from, good.approvals], [WS, ANN.id, 'Acme Co', 'Ann Studio', true])
  assert.equal(await find(world(null)), null, 'turned off')
  assert.equal(await find(world({ workspace_id: BENS })), null, 'a row naming someone else\'s workspace')
  assert.equal(await find(world({ workspace_id: HOME })), null, 'a personal workspace')
  for (const bad of ['', 'expired', null, `${TOKEN}x`, { a: 1 }]) assert.equal(await find(world(), bad), null)
  const db = world(); db.tables.usage_events[0].event_type = 'page_view'
  assert.equal(await find(db), null, 'any other event\'s id is not a key')
  await assert.rejects(find(fakeDb({}, { fail: { 'select usage_events': true } })), /read failed/)
})

test('only the owner makes, changes or turns off a link, and a new one ends the old', async () => {
  const call = (db, method, body, user = ANN, plan) => { const a = app(db, { user, plan }); return a.load('app/api/workspaces/client-link/route.ts')[method](a.ask(`/?workspaceId=${WS}`, body)) }
  for (const m of ['POST', 'PATCH', 'DELETE']) {
    const db = world()
    assert.equal((await call(db, m, { workspaceId: WS, from: 'X', approvals: false }, BEN)).status, 403, m)
    assert.equal((await call(db, m, { workspaceId: WS }, null)).status, 401, m)
    assert.equal(db.tables.usage_events[0].metadata.approvals, true)
  }
  const member = world(null, { team_members: [{ owner_id: ANN.id, email: BEN.email, role: 'admin', status: 'active' }] })
  assert.equal((await call(member, 'POST', { workspaceId: WS, from: 'Ben' }, BEN)).status, 403, 'an admin on the team is not the owner')

  const db = world(null)
  assert.equal((await call(db, 'POST', { workspaceId: WS, from: 'Ann' }, ANN, 'free')).status, 403)
  assert.equal((await call(db, 'POST', { workspaceId: HOME, from: 'Ann' })).status, 400)
  assert.equal((await call(db, 'POST', { workspaceId: WS, from: '  ' })).status, 400)
  const made = await call(db, 'POST', { workspaceId: WS, from: 'Ann' })
  assert.deepEqual([made.body.link.from, made.body.link.approvals], ['Ann', false])
  assert.equal((await call(db, 'POST', { workspaceId: WS, from: 'Ann' })).body.link.url, made.body.link.url, 'pressing twice makes one')
  assert.equal(db.tables.usage_events.length, 1)

  const live = world(), fresh = await call(live, 'POST', { workspaceId: WS, fresh: true })
  assert.ok(!fresh.body.link.url.includes(TOKEN)); assert.equal(live.tables.usage_events.length, 1)
  assert.equal(fresh.body.link.approvals, true, 'the choice is kept')
  assert.equal((await call(live, 'PATCH', { workspaceId: WS, approvals: false })).body.link.approvals, false)
  assert.equal((await call(live, 'DELETE', { workspaceId: WS })).body.link, null)
  assert.equal(live.tables.usage_events.length, 0)
})

// ── Connecting ──────────────────────────────────────────────────────────────

test('a connect starts only from a press on the page', async () => {
  const go = async (body, { type, token = TOKEN, db = world() } = {}) => { const a = app(db); return [await a.load('app/api/client/[token]/connect/route.ts').POST(a.ask('/', body, type), withToken(token)), a] }
  const [ok, a] = await go({ platform: 'linkedin' })
  assert.equal(ok.body.url, '/api/accounts/linkedin/connect?client=1')
  assert.deepEqual([a.set[0].name, a.set[0].value, a.set[0].httpOnly, a.set[0].sameSite], ['client_connect', TOKEN, true, 'lax'])
  // A form on another site can send these types without asking; JSON it can't.
  for (const type of ['text/plain', 'application/x-www-form-urlencoded', null]) assert.equal((await go({ platform: 'linkedin' }, { type }))[0].status, 415)
  for (const platform of ['discord', 'bluesky', 'instagram', '', null]) assert.equal((await go({ platform }))[0].status, 400)
  assert.equal((await go({ platform: 'linkedin' }, { token: id(99) }))[0].status, 404)
})

const LINKEDIN = { 'linkedin.com/oauth': { access_token: 'tok', expires_in: 5184000 }, 'v2/userinfo': { sub: 'li-1', given_name: 'Cleo', family_name: 'Client' } }
async function callback(file, answers, { db, user = null, jar, query }) {
  const real = globalThis.fetch
  globalThis.fetch = async url => { const k = Object.keys(answers).find(a => String(url).includes(a)); return { ok: true, status: 200, json: async () => answers[k], text: async () => '' } }
  try { const a = app(db, { user, jar }); return { to: (await a.load(file).GET(a.ask(`/cb?${query}`))).to, jar } } finally { globalThis.fetch = real }
}
const LI = 'app/api/linkedin/callback/route.ts'

test('a client with no account here connects LinkedIn into the agency\'s client workspace', async () => {
  const db = world(), jar = { client_connect: TOKEN, linkedin_oauth_state: 'client-abc' }
  const { to } = await callback(LI, LINKEDIN, { db, jar, query: 'code=c&state=client-abc' })
  assert.equal(to, `/client/${TOKEN}?success=linkedin_connected`)
  const [row] = db.tables.connected_accounts
  assert.deepEqual([row.user_id, row.workspace_id, row.account_name], [ANN.id, WS, 'Cleo Client'])
  assert.equal(db.tables.platform_account_registry[0].connected_to_user, ANN.id)
  assert.equal(db.tables.notifications[0].user_id, ANN.id)
  assert.match(db.tables.notifications[0].title, /Acme Co connected LinkedIn/)
})

test('a client signed in to their own SocialMate account still connects for the agency', async () => {
  const db = world()
  await callback(LI, LINKEDIN, { db, user: BEN, jar: { client_connect: TOKEN, linkedin_oauth_state: 'client-abc' }, query: 'code=c&state=client-abc' })
  assert.equal(db.tables.connected_accounts[0].user_id, ANN.id)
})

test('a client cookie left behind never carries someone\'s own connect away', async () => {
  const db = world()
  const { to } = await callback(LI, LINKEDIN, { db, user: BEN, jar: { client_connect: TOKEN, linkedin_oauth_state: 'abc' }, query: 'code=c&state=abc' })
  assert.equal(to, '/accounts?success=linkedin_connected')
  assert.deepEqual([db.tables.connected_accounts[0].user_id, db.tables.connected_accounts[0].workspace_id], [BEN.id, null])
  assert.equal(db.tables.notifications.length, 0)
})

test('without the cookie, or with the link off, nothing is saved', async () => {
  for (const [db, jar] of [[world(), {}], [world(null), { client_connect: TOKEN }]]) {
    const { to } = await callback(LI, LINKEDIN, { db, user: BEN, jar: { ...jar, linkedin_oauth_state: 'client-abc' }, query: 'code=c&state=client-abc' })
    assert.match(to, /^\/client\//); assert.equal(db.tables.connected_accounts.length, 0)
  }
  const denied = await callback(LI, LINKEDIN, { db: world(), jar: { client_connect: TOKEN, linkedin_oauth_state: 'client-abc' }, query: 'error=denied&state=client-abc' })
  assert.equal(denied.to, `/client/${TOKEN}?error=linkedin_denied`)
})

test('the client\'s account keeps the one-account rule, and one the agency holds elsewhere says so', async () => {
  const run = (user_id, workspace_id) => { const db = world({}, { connected_accounts: [{ id: 'x', user_id, workspace_id, platform: 'linkedin', platform_user_id: 'li-1' }] }); return callback(LI, LINKEDIN, { db, jar: { client_connect: TOKEN, linkedin_oauth_state: 'client-abc' }, query: 'code=c&state=client-abc' }).then(r => [r.to, db]) }
  assert.match((await run(BEN.id, null))[0], /error=linkedin_already_connected/)
  assert.match((await run(ANN.id, OTHER))[0], /error=linkedin_elsewhere/)
  const [to, db] = await run(ANN.id, WS)
  assert.match(to, /success=linkedin_connected/); assert.equal(db.tables.connected_accounts.length, 1)
})

test('X, YouTube and TikTok do the same', async () => {
  const cases = {
    twitter: ['app/api/accounts/twitter/callback/route.ts', { 'oauth2/token': { access_token: 't', refresh_token: 'r', expires_in: 7200 }, 'users/me': { data: { id: 'x-1', username: 'cleo' } } }, { twitter_code_verifier: 'v' }],
    youtube: ['app/api/accounts/youtube/callback/route.ts', { 'googleapis.com/token': { access_token: 't', refresh_token: 'r', expires_in: 3600 }, 'youtube/v3': { items: [{ id: 'yt-1', snippet: { title: 'Cleo' } }] } }, {}],
    tiktok:  ['app/api/tiktok/callback/route.ts', { 'oauth/token': { access_token: 't', refresh_token: 'r', expires_in: 3600, open_id: 'tt-1' }, 'user/info': { data: { user: { display_name: 'Cleo' } } } }, {}],
  }
  for (const [p, [file, answers, extra]] of Object.entries(cases)) {
    const db = world()
    const { to } = await callback(file, answers, { db, jar: { client_connect: TOKEN, [`${p}_oauth_state`]: 'client-abc', ...extra }, query: 'code=c&state=client-abc' })
    assert.equal(to, `/client/${TOKEN}?success=${p}_connected`, p)
    assert.deepEqual([db.tables.connected_accounts[0].user_id, db.tables.connected_accounts[0].workspace_id], [ANN.id, WS], p)
    assert.equal(db.tables.usage_events.length, 1, `${p}: a client is not counted in the funnel`)
  }
})

test('Bluesky takes the link, and a workspace named in the request is ignored', async () => {
  const real = globalThis.fetch
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ accessJwt: 'a', refreshJwt: 'r', did: 'did:1', handle: 'cleo.bsky.social' }) })
  try {
    const go = async (body, db = world(), user = null) => { const a = app(db, { user }); return [await a.load('app/api/accounts/bluesky/connect/route.ts').POST(a.ask('/', { handle: 'cleo', appPassword: 'p', ...body })), db] }
    const [ok, db] = await go({ clientToken: TOKEN, workspaceId: BENS })
    assert.equal(ok.status, 200); assert.deepEqual([db.tables.connected_accounts[0].user_id, db.tables.connected_accounts[0].workspace_id], [ANN.id, WS])
    for (const clientToken of [id(99), '', null]) { const [no, d] = await go({ clientToken }, world(), BEN); assert.equal(no.status, 401); assert.equal(d.tables.connected_accounts.length, 0) }
    assert.equal((await go({}))[0].status, 401, 'nobody signed in, no link')
  } finally { globalThis.fetch = real }
})

test('every sign-in a client can start marks its state, and its callback reads it', () => {
  const pairs = { 'app/api/accounts/linkedin/connect': LI, 'app/api/accounts/twitter/connect': 'app/api/accounts/twitter/callback/route.ts', 'app/api/tiktok/auth': 'app/api/tiktok/callback/route.ts', 'app/api/accounts/youtube/connect': 'app/api/accounts/youtube/callback/route.ts' }
  for (const [start, back] of Object.entries(pairs)) {
    assert.match(read(`${start}/route.ts`), /newOAuthState\(request\)/, start)
    assert.match(read(back), /connectorFor\(cookieStore, supabase, state\)/, back)
    assert.match(read(back), /connectHome\(cookieStore, state\)/, back)
  }
})

// ── Approving ───────────────────────────────────────────────────────────────

const review = async (db, body, token = TOKEN) => {
  const a = app(db), { reviewStamp } = a.load('lib/client-link.ts')
  const p = db.tables.posts.find(x => x.id === body.postId)
  const res = await a.load('app/api/client/[token]/review/route.ts').POST(a.ask('/', { stamp: p && reviewStamp(p), ...body }), withToken(token))
  return [res, a]
}

test('a client\'s yes schedules the post and wakes it at its time', async () => {
  const db = world({}, { posts: [post(30)] })
  const [res, a] = await review(db, { postId: id(30), answer: 'approve' })
  assert.deepEqual([res.status, res.body.postNow], [200, false])
  const [p] = db.tables.posts
  assert.deepEqual([p.status, p.approval_status, p.metadata.client_review, p.metadata.accounts.linkedin.id], ['scheduled', 'approved', 'approved', 'a'])
  assert.deepEqual(a.sent, [{ name: 'post/scheduled', data: { postId: id(30), scheduledAt: '2099-01-01T09:00:00Z' } }])
  assert.match(db.tables.notifications[0].title, /Acme Co approved/)
  assert.equal((await review(db, { postId: id(30), answer: 'approve' }))[0].status, 409, 'twice is once')
})

test('no time, or a time that passed while it waited, means now', async () => {
  for (const scheduled_at of [null, '2020-01-01T00:00:00Z']) {
    const [res, a] = await review(world({}, { posts: [post(30, { scheduled_at })] }), { postId: id(30), answer: 'approve' })
    assert.equal(res.body.postNow, true); assert.equal(a.sent.length, 1)
  }
})

test('asking for a change returns it to drafts with the note, and tells the author and the owner', async () => {
  const db = world({}, { posts: [post(30, { user_id: BEN.id })] })
  assert.equal((await review(db, { postId: id(30), answer: 'change', note: '  ' }))[0].status, 400)
  const [res, a] = await review(db, { postId: id(30), answer: 'change', note: 'Drop the emoji' })
  assert.equal(res.status, 200); assert.equal(a.sent.length, 0)
  const [p] = db.tables.posts
  assert.deepEqual([p.status, p.rejection_reason, 'client_review' in p.metadata, !!p.metadata.accounts], ['draft', 'Drop the emoji', false, true])
  assert.deepEqual(db.tables.notifications.map(n => n.user_id).sort(), [ANN.id, BEN.id].sort())
})

test('a link reaches only its own client\'s waiting posts', async () => {
  const others = { 'another client\'s': { workspace_id: OTHER }, 'a team member\'s, not yet passed on': { metadata: {} }, 'a draft': { status: 'draft' }, 'one already out': { status: 'published' } }
  for (const [what, over] of Object.entries(others)) {
    const db = world({}, { posts: [post(30, over)] }), before = JSON.stringify(db.tables.posts)
    assert.equal((await review(db, { postId: id(30), answer: 'approve' }))[0].status, 409, what)
    assert.equal(JSON.stringify(db.tables.posts), before, what)
  }
  const db = world({ approvals: false }, { posts: [post(30)] })
  assert.equal((await review(db, { postId: id(30), answer: 'approve' }))[0].status, 404, 'approval turned off')
  assert.equal((await review(world({}, { posts: [post(30)] }), { postId: id(30), answer: 'approve' }, id(99)))[0].status, 404)
})

test('a yes to one version never sends another', async () => {
  const { reviewStamp } = app(world()).load('lib/client-link.ts')
  for (const change of [{ content: 'Different' }, { media_urls: ['https://x/a.png'] }, { platforms: ['twitter'] }, { scheduled_at: '2099-01-02T09:00:00Z' }]) {
    const db = world({}, { posts: [post(30, change)] })
    const [res, a] = await review(db, { postId: id(30), answer: 'approve', stamp: reviewStamp(post(30)) })
    assert.deepEqual([res.status, res.body.changed, a.sent.length, db.tables.posts[0].status], [409, true, 0, 'pending_approval'])
  }
  assert.equal(reviewStamp(post(30)), reviewStamp(post(30, { scheduled_at: '2099-01-01T09:00:00+00:00' })), 'the same time written two ways')
})

test('the owner\'s yes to a team member\'s post passes it on, and a second one approves for the client', async () => {
  const db = world({}, { posts: [post(30, { user_id: BEN.id, metadata: {} })] })
  const press = (user = ANN) => { const a = app(db, { user }); return a.load('app/api/posts/[id]/approve/route.ts').PATCH(a.ask('/', {}), { params: Promise.resolve({ id: id(30) }) }).then(r => [r, a.sent]) }
  assert.equal((await press(BEN))[0].status, 403)
  const [first, none] = await press()
  assert.deepEqual([first.body.sentToClient, none.length, db.tables.posts[0].status], [true, 0, 'pending_approval'])
  const [second, woke] = await press()
  assert.deepEqual([second.body.status, woke.length, db.tables.posts[0].metadata.client_review], ['scheduled', 1, 'skipped'])
  const plain = world(null, { posts: [post(31, { user_id: BEN.id, metadata: null })] }), a = app(plain, { user: ANN })
  const r = await a.load('app/api/posts/[id]/approve/route.ts').PATCH(a.ask('/', {}), { params: Promise.resolve({ id: id(31) }) })
  assert.deepEqual([r.body.status, plain.tables.posts[0].metadata], ['scheduled', null], 'no client page: as before')
})

test('every route that sends what someone wrote asks first, and a check that fails sends nothing', async () => {
  for (const f of ['create', 'create-thread', 'auto-schedule']) assert.match(read(`app/api/posts/${f}/route.ts`), /await waitsForClient\(/, f)
  const create = read('app/api/posts/create/route.ts')
  assert.ok(create.indexOf('if (forClient) {') < create.indexOf('// ── SCHEDULED PATH') && create.indexOf('if (forClient) {') < create.indexOf('await publishToAll('))
  const db = world(), { waitsForClient } = app(db).load('lib/client-link.ts')
  const at = (workspaceId, isPersonal = false) => ({ ownerId: ANN.id, workspaceId, isPersonal })
  assert.equal(await waitsForClient(db, at(WS)), true)
  assert.equal(await waitsForClient(db, at(OTHER)), false, 'one client\'s choice is not another\'s')
  assert.equal(await waitsForClient(db, at(HOME, true)), false)
  await assert.rejects(waitsForClient(fakeDb({}, { fail: { 'select usage_events': true } }), at(WS)))
})

test('the address is a key, so nothing keeps it or sends it on', () => {
  const page = read('app/client/[token]/page.tsx')
  assert.match(page, /referrer: 'no-referrer'/); assert.match(page, /index: false/)
  assert.ok(!/access_token|refresh_token/.test(page), 'no token is read for the page')
  assert.match(read('lib/visits.ts'), /PERSONAL = .*\|client\)/)
  for (const f of ['lib/cookie-consent.ts', 'lib/attribution-client.ts']) assert.match(read(f), /startsWith\('\/client\/'\)\) return/, f)
})
