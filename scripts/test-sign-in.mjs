#!/usr/bin/env node
/**
 * Tests for lib/sign-in.ts and the auth callback that uses it.
 *
 * The callback ran up to ten database calls one after another before it
 * redirected, and Vercel measured it at 1.31 s (p75, Nov 20 to 27, 2026), all of
 * it inside /onboarding's time to first byte. Now it waits for two reads, side by
 * side, and hands the rest to after(). These tests hold the bookkeeping to what
 * the callback always did, and the callback to waiting on nothing else.
 *
 * Since Nov 29, 2026 they also hold the other door in: a password sign-in
 * (/api/auth/track-login) takes the same first sign-in steps when the
 * confirmation link opened in another browser and the callback could not.
 *
 *   node scripts/test-sign-in.mjs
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
const read = p => readFileSync(join(root, p), 'utf8')

function load(rel, stubs) {
  const { outputText } = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  const localRequire = id => {
    if (stubs[id]) return stubs[id]
    if (id.startsWith('@/lib/')) return load(`lib/${id.slice('@/lib/'.length)}.ts`, stubs)
    return require(id)
  }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, localRequire)
  return mod.exports
}

/** lib/sign-in.ts with Inngest replaced by a recorder. */
function freshSignIn() {
  const sent = []
  const inngest = { send: event => { sent.push(event); return Promise.resolve({ ids: ['e1'] }) } }
  return { mod: load('lib/sign-in.ts', { '@/lib/inngest': { inngest } }), sent }
}

/**
 * A fake service-role client. Each from() is one call; `answers` gives the
 * result by "table.kind" (select, insert, upsert) or "rpc:name".
 */
function fakeAdmin(answers = {}) {
  const calls = []
  const answer = (key, fallback) => Promise.resolve(answers[key] ?? fallback)
  const admin = {
    from(table) {
      const call = { table, ops: [] }
      calls.push(call)
      const kind = () => (call.ops.find(o => o[0] === 'insert' || o[0] === 'upsert')?.[0] ?? 'select')
      const q = {
        select: c => { call.ops.push(['select', c]); return q },
        eq: (c, v) => { call.ops.push(['eq', c, v]); return q },
        in: (c, v) => { call.ops.push(['in', c, v]); return q },
        limit: n => { call.ops.push(['limit', n]); return q },
        maybeSingle: () => { call.ops.push(['maybeSingle']); return q },
        single: () => { call.ops.push(['single']); return q },
        insert: row => { call.ops.push(['insert', row]); return q },
        upsert: (row, opts) => { call.ops.push(['upsert', row, opts]); return q },
        then: (resolve, reject) => answer(`${table}.${kind()}`, kind() === 'select' ? { data: null, error: null } : { error: null }).then(resolve, reject),
      }
      return q
    },
    rpc(name, args) {
      calls.push({ rpc: name, args })
      return answer(`rpc:${name}`, { data: null, error: null })
    },
  }
  return {
    admin,
    calls,
    /** "table.kind" or "rpc:name" for every call, in order. */
    kinds: () => calls.map(c => (c.rpc ? `rpc:${c.rpc}` : `${c.table}.${c.ops.find(o => o[0] === 'insert' || o[0] === 'upsert')?.[0] ?? 'select'}`)),
    /** The row an insert or upsert call sent. */
    row: i => calls[i].ops.find(o => o[0] === 'insert' || o[0] === 'upsert')[1],
    opts: i => calls[i].ops.find(o => o[0] === 'upsert')[2],
  }
}

// Failures are logged, not thrown; keep them for the assertions and out of the output.
const logged = []
console.warn = (...args) => logged.push(args.join(' '))
console.error = (...args) => logged.push(args.join(' '))

const RETURNING = { id: 'u1', email: 'back@example.com', user_metadata: {}, app_metadata: { provider: 'email' } }
const NEW_GOOGLE = {
  id: 'u2',
  email: 'new@example.com',
  user_metadata: { full_name: 'Pat Lee', newsletter_opted_in: true },
  app_metadata: { provider: 'google' },
}

test('the personal workspace is created only when the read finds none', async () => {
  const { ensurePersonalWorkspace } = freshSignIn().mod

  let db = fakeAdmin({ 'workspaces.select': { data: { id: 'w1' }, error: null } })
  await ensurePersonalWorkspace(db.admin, 'u1')
  assert.deepEqual(db.kinds(), ['workspaces.select'])
  assert.deepEqual(db.calls[0].ops.filter(o => o[0] === 'eq'), [['eq', 'owner_id', 'u1'], ['eq', 'is_personal', true]])
  // Two personal workspaces still read as "has one": limit(1), never single().
  assert.ok(db.calls[0].ops.some(o => o[0] === 'limit' && o[1] === 1))
  assert.ok(db.calls[0].ops.some(o => o[0] === 'maybeSingle'))
  assert.ok(!db.calls[0].ops.some(o => o[0] === 'single'))

  db = fakeAdmin({ 'workspaces.select': { data: null, error: null } })
  await ensurePersonalWorkspace(db.admin, 'u1')
  assert.deepEqual(db.kinds(), ['workspaces.select', 'workspaces.insert'])
  assert.deepEqual(db.row(1), { owner_id: 'u1', name: 'Personal', is_personal: true })

  db = fakeAdmin({ 'workspaces.select': { data: null, error: { message: 'canceling statement due to statement timeout' } } })
  await ensurePersonalWorkspace(db.admin, 'u1')
  assert.deepEqual(db.kinds(), ['workspaces.select'], 'a failed read is not "no workspace", so nothing is created')
  assert.ok(logged.some(l => l.includes('personal workspace read failed')))
})

test('a returning sign-in only counts the login', async () => {
  const { mod, sent } = freshSignIn()
  const db = fakeAdmin()
  await mod.recordSignIn(db.admin, RETURNING, { isNewAccount: false, attribution: {} })
  assert.deepEqual(db.kinds(), ['rpc:increment_login_count'])
  assert.deepEqual(db.calls[0].args, { p_user_id: 'u1' })
  assert.equal(sent.length, 0)
})

test("a new account's first sign-in records the signup, starts the welcome emails and keeps its choices", async () => {
  const { mod, sent } = freshSignIn()
  const db = fakeAdmin()
  const attribution = { source: 'chatgpt.com', referrer: 'https://chatgpt.com/', landing: '/for/tiktok-creators' }
  await mod.recordSignIn(db.admin, NEW_GOOGLE, { isNewAccount: true, attribution })

  assert.deepEqual(db.kinds(), [
    'user_settings.select',        // welcome_email_sent
    'usage_events.insert',         // funnel_signup_completed
    'user_settings.upsert',        // welcome_email_sent: true
    'user_settings.upsert',        // iris_opt_in
    'rpc:increment_login_count',
    'user_settings.upsert',        // signup_source, signup_referrer
  ])
  assert.deepEqual(db.row(1), {
    user_id: 'u2',
    event_type: 'funnel_signup_completed',
    metadata: { provider: 'google', landing: '/for/tiktok-creators', referrer_host: 'chatgpt.com', utm_source: 'chatgpt.com' },
  })
  assert.deepEqual(db.row(2), { user_id: 'u2', welcome_email_sent: true })
  assert.deepEqual(db.opts(2), { onConflict: 'user_id' })
  assert.deepEqual(sent, [{ id: 'user-signup-u2', name: 'user/signup', data: { email: 'new@example.com', firstName: 'Pat' } }])
  assert.deepEqual(db.row(3), { user_id: 'u2', iris_opt_in: true })
  assert.deepEqual(db.row(5), { user_id: 'u2', signup_source: 'chatgpt.com', signup_referrer: 'https://chatgpt.com/' })
})

test('a second first sign-in records no second signup and sends no second welcome', async () => {
  const { mod, sent } = freshSignIn()
  const db = fakeAdmin({ 'user_settings.select': { data: { welcome_email_sent: true }, error: null } })
  await mod.recordSignIn(db.admin, NEW_GOOGLE, { isNewAccount: true, attribution: {} })
  assert.deepEqual(db.kinds(), ['user_settings.select', 'user_settings.upsert', 'rpc:increment_login_count'])
  assert.deepEqual(db.row(1), { user_id: 'u2', iris_opt_in: true }, 'the newsletter choice is still kept')
  assert.equal(sent.length, 0)
})

test('a referral credits the partner, never the person themself', async () => {
  const { mod } = freshSignIn()

  // Typed in capitals, stored in lowercase, as every code is.
  let db = fakeAdmin({ 'user_settings.select': { data: { user_id: 'partner', referral_code: 'pat10' }, error: null } })
  await mod.recordSignIn(db.admin, RETURNING, { isNewAccount: false, attribution: {}, refCode: 'PAT10' })
  assert.deepEqual(db.kinds(), ['user_settings.select', 'referral_conversions.upsert', 'rpc:increment_login_count'])
  assert.deepEqual(db.calls[0].ops.find(o => o[0] === 'in'), ['in', 'referral_code', ['PAT10', 'pat10']])
  assert.ok(db.calls[0].ops.some(o => o[0] === 'limit' && o[1] === 1))
  const row = db.row(1)
  assert.equal(row.affiliate_user_id, 'partner')
  assert.equal(row.referred_user_id, 'u1')
  assert.equal(row.referral_code, 'pat10', 'the stored spelling')
  assert.equal(row.status, 'pending')
  assert.equal(Date.parse(row.lock_expires_at) - Date.parse(row.converted_at) >= 60 * 864e5 - 1000, true, '60-day lock')
  assert.deepEqual(db.opts(1), { onConflict: 'referred_user_id', ignoreDuplicates: true })

  db = fakeAdmin({ 'user_settings.select': { data: { user_id: 'u1', referral_code: 'mine' }, error: null } })
  await mod.recordSignIn(db.admin, RETURNING, { isNewAccount: false, attribution: {}, refCode: 'MINE' })
  assert.deepEqual(db.kinds(), ['user_settings.select', 'rpc:increment_login_count'])

  db = fakeAdmin({ 'user_settings.select': { data: null, error: { message: 'boom' } } })
  await mod.recordSignIn(db.admin, RETURNING, { isNewAccount: false, attribution: {}, refCode: 'PAT10' })
  assert.deepEqual(db.kinds(), ['user_settings.select', 'rpc:increment_login_count'])

  // Some sites add ?ref=their-site; that can never be a code, so nothing is looked up.
  db = fakeAdmin()
  await mod.recordSignIn(db.admin, RETURNING, { isNewAccount: false, attribution: {}, refCode: 'chatgpt.com' })
  assert.deepEqual(db.kinds(), ['rpc:increment_login_count'])
})

test('without the login-count function, the count is written directly', async () => {
  const { mod } = freshSignIn()
  const db = fakeAdmin({
    'rpc:increment_login_count': { data: null, error: { message: 'Could not find the function' } },
    'user_settings.select': { data: { login_count: 4 }, error: null },
  })
  await mod.recordSignIn(db.admin, RETURNING, { isNewAccount: false, attribution: {} })
  assert.deepEqual(db.kinds(), ['rpc:increment_login_count', 'user_settings.select', 'user_settings.upsert'])
  assert.equal(db.row(2).login_count, 5)
  assert.equal(db.row(2).user_id, 'u1')
})

test('a failed step is logged and the rest still run', async () => {
  const { mod, sent } = freshSignIn()
  logged.length = 0
  const db = fakeAdmin({ 'user_settings.upsert': { error: { message: 'new row violates check constraint' } } })
  await mod.recordSignIn(db.admin, NEW_GOOGLE, { isNewAccount: true, attribution: { source: 'google' } })
  assert.ok(db.kinds().includes('rpc:increment_login_count'))
  assert.equal(sent.length, 1, 'the welcome emails still start')
  assert.ok(logged.some(l => l.includes('welcome flag write failed')))
  assert.ok(logged.some(l => l.includes('attribution write failed')))
})

// ── A first sign-in that skipped the callback (Nov 29, 2026) ─────────────────
// The confirmation link's exchange needs a cookie from the browser the signup
// started in. Opened anywhere else, the callback could not sign the person in,
// sent them to a bare /login, and their password sign-in there never recorded
// the signup or started the welcome emails: 12 of 34 confirmed email signups
// from Oct 15 to Nov 29.

const newAccount = load('lib/new-account.ts', {})
const attributionLib = load('lib/attribution.ts', {})

const NOW = Date.parse('2026-11-29T16:00:00Z')
const minutesAgo = m => new Date(NOW - m * 60_000).toISOString()

test('a password sign-in is a first sign-in only within a day of confirming, and only once', () => {
  const { isFirstPasswordSignIn, mayBeFirstPasswordSignIn, isFirstSignIn } = newAccount

  // Nov 28: confirmed 16 s after signing up, signed in with the password a minute later.
  const nov28 = { created_at: minutesAgo(1.5), email_confirmed_at: minutesAgo(1.25) }
  assert.equal(isFirstPasswordSignIn(nov28, false, NOW), true)
  assert.equal(isFirstPasswordSignIn(nov28, true, NOW), false, 'the callback already welcomed it')

  // Confirmed on the phone last night, signing in on the laptop today.
  assert.equal(isFirstPasswordSignIn({ created_at: minutesAgo(20 * 60 + 2), email_confirmed_at: minutesAgo(20 * 60) }, false, NOW), true)
  // A day and a minute: an older account that was never welcomed is not welcomed now.
  assert.equal(isFirstPasswordSignIn({ created_at: minutesAgo(24 * 60 + 2), email_confirmed_at: minutesAgo(24 * 60 + 1) }, false, NOW), false)
  assert.equal(isFirstPasswordSignIn({ created_at: minutesAgo(45 * 24 * 60), email_confirmed_at: minutesAgo(45 * 24 * 60) }, false, NOW), false)

  // Unconfirmed, or a confirmation time from the future: no.
  assert.equal(mayBeFirstPasswordSignIn({ created_at: minutesAgo(5), email_confirmed_at: null }, NOW), false)
  assert.equal(mayBeFirstPasswordSignIn({ created_at: minutesAgo(300), email_confirmed_at: new Date(NOW + 60_000).toISOString() }, NOW), false)

  // The callback's rule is unchanged: created under a minute ago, or confirmed in the last 15.
  assert.equal(isFirstSignIn({ created_at: minutesAgo(0.5) }, NOW), true)
  assert.equal(isFirstSignIn({ created_at: minutesAgo(30), email_confirmed_at: minutesAgo(14) }, NOW), true)
  assert.equal(isFirstSignIn({ created_at: minutesAgo(30), email_confirmed_at: minutesAgo(16) }, NOW), false)
})

/** A next/headers cookie jar that records what changed. */
function fakeJar(initial = {}) {
  const jar = new Map(Object.entries(initial))
  const changes = []
  return {
    get: name => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name, value, options) => { changes.push(['set', name, value, options]); jar.set(name, value) },
    delete: name => { changes.push(['delete', name]); jar.delete(name) },
    changes,
  }
}

test("a first sign-in in another browser still gets the account's source and onboarding's TikTok lead", () => {
  const { startNewAccount } = freshSignIn().mod
  const { ATTRIBUTION_COOKIES, ATTRIBUTION_DONE_COOKIE, ONBOARDING_LEAD_COOKIE } = attributionLib

  // The second browser has no attribution cookies, only what signup saved on the account.
  const jar = fakeJar()
  const user = { user_metadata: { attribution: { source: 'chatgpt.com', landing: '/for/tiktok-creators' } } }
  assert.deepEqual(startNewAccount(jar, user), { source: 'chatgpt.com', landing: '/for/tiktok-creators' })
  const sets = jar.changes.filter(c => c[0] === 'set')
  assert.deepEqual(sets.map(c => [c[1], c[2]]), [[ONBOARDING_LEAD_COOKIE, 'tiktok'], [ATTRIBUTION_DONE_COOKIE, '1']])
  for (const c of sets) assert.deepEqual([c[3].path, c[3].sameSite], ['/', 'lax'])
  assert.deepEqual(
    jar.changes.filter(c => c[0] === 'delete').map(c => c[1]).sort(),
    Object.values(ATTRIBUTION_COOKIES).sort(),
  )

  // The same browser: its cookies win over the saved copy, as in the callback.
  const cookies = { [ATTRIBUTION_COOKIES.source]: 'google', [ATTRIBUTION_COOKIES.landing]: '%2Fblog%2Fbest-time-to-post' }
  const sameBrowser = fakeJar(cookies)
  const got = startNewAccount(sameBrowser, user)
  assert.equal(got.source, 'google')
  assert.equal(got.landing, '/blog/best-time-to-post')
  assert.ok(!sameBrowser.changes.some(c => c[1] === ONBOARDING_LEAD_COOKIE), 'no TikTok lead for a blog landing')
})

test('a link the callback cannot use sends the person to /login with the reason', () => {
  const { failedLinkPath } = newAccount
  const q = s => new URLSearchParams(s)

  assert.equal(failedLinkPath(q('code=abc'), 'pkce_code_verifier_not_found'), '/login?link=other-browser')
  assert.equal(
    failedLinkPath(q('code=abc&redirect=%2Ftiktok%2Fstudio'), 'pkce_code_verifier_not_found'),
    '/login?redirect=%2Ftiktok%2Fstudio&link=other-browser',
  )
  assert.equal(failedLinkPath(q('code=abc'), 'bad_code_verifier'), '/login?link=failed')
  assert.equal(failedLinkPath(q('code=abc'), undefined), '/login?link=failed', 'a code with no session and no error')
  // An expired or used link: Supabase reports it in the query, with no code.
  assert.equal(
    failedLinkPath(q('error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')),
    '/login?link=failed',
  )
  assert.equal(failedLinkPath(q('')), '/login', 'a bare visit is sent to /login as before')

  // Only a path on this site is passed on.
  assert.equal(failedLinkPath(q('code=x&redirect=%2F%2Fevil.example'), 'pkce_code_verifier_not_found'), '/login?link=other-browser')
  assert.equal(failedLinkPath(q('code=x&redirect=https%3A%2F%2Fevil.example'), 'pkce_code_verifier_not_found'), '/login?link=other-browser')
  assert.equal(failedLinkPath(q('code=x&redirect=%2F%5Cevil.example'), 'pkce_code_verifier_not_found'), '/login?link=other-browser')

  // Every reason it can give has words on the sign-in page.
  const login = read('app/login/page.tsx')
  assert.match(login, /'other-browser': \{\s*title:/)
  assert.match(login, /\n {2}failed: \{\s*title:/)
})

test('wiring: a password sign-in takes the callback\'s first sign-in steps when the account needs them', () => {
  const src = read('app/api/auth/track-login/route.ts')
  assert.match(src, /import \{ NextResponse, after \} from 'next\/server'/)
  assert.match(src, /import \{ recordSignIn, startNewAccount \} from '@\/lib\/sign-in'/)

  // A returning account skips the read; one that may be new reads the welcome flag.
  assert.match(src, /if \(mayBeFirstPasswordSignIn\(user\)\) \{\s*const \{ data: settings, error \} = await admin\s*\.from\('user_settings'\)\s*\.select\('welcome_email_sent'\)/)
  assert.match(src, /else isNewAccount = isFirstPasswordSignIn\(user, settings\?\.welcome_email_sent === true\)/)

  // Cookies before after(), the bookkeeping inside it, with the function the callback uses.
  const startAt = src.indexOf('const attribution = isNewAccount ? startNewAccount(cookieStore, user) : {}')
  const afterAt = src.indexOf('after(() => recordSignIn(admin, user, { isNewAccount, attribution }))')
  assert.ok(startAt > 0 && afterAt > startAt)
  assert.equal((src.slice(afterAt).match(/\bawait\b/g) ?? []).length, 0, 'nothing waits after the bookkeeping is handed off')

  // One login count (lib/sign-in.ts), not a second copy here.
  assert.doesNotMatch(src, /\.rpc\(|login_count:/)

  // The login page waits for it only when the account may be brand new.
  const login = read('app/login/page.tsx')
  assert.match(login, /import \{ mayBeFirstPasswordSignIn, safeRedirectPath \} from '@\/lib\/new-account'/)
  assert.match(login, /const tracked = fetch\('\/api\/auth\/track-login', \{ method: 'POST', keepalive: true \}\)\.catch\(\(\) => \{\}\)\s*if \(mayBeFirstPasswordSignIn\(data\.user\)\) \{\s*await Promise\.race\(\[tracked, new Promise\(resolve => setTimeout\(resolve, 2000\)\)\]\)/)
  assert.match(login, /const linkNote = LINK_NOTES\[searchParams\.get\('link'\) \?\? ''\]/)
})

// ── Email links that work in any browser (Nov 29, 2026) ──────────────────────
// Supabase's email templates send a token hash to app/auth/confirm, which
// checks it on the server, so the link no longer depends on the browser the
// signup started in. Both link routes finish with finishLinkSignIn.

/** A user as Supabase returns it, signed up `minutes` ago and confirmed just after. */
function linkUser({ minutes = 0.5, metadata = {} } = {}) {
  return {
    id: 'u9',
    email: 'pat@example.com',
    created_at: new Date(Date.now() - minutes * 60_000).toISOString(),
    email_confirmed_at: new Date(Date.now() - minutes * 60_000 + 10_000).toISOString(),
    user_metadata: metadata,
    app_metadata: { provider: 'email' },
  }
}

/** Runs finishLinkSignIn with fakes, recording the order of cookie changes and the after() hand-off. */
async function finish({ user, onboarded, redirect = null, cookies = {} }) {
  const { mod, sent } = freshSignIn()
  const db = fakeAdmin({
    'profiles.select': { data: { onboarding_completed: onboarded }, error: null },
    'workspaces.select': { data: { id: 'w1' }, error: null },
  })
  const events = []
  const jar = fakeJar(cookies)
  const origSet = jar.set, origDelete = jar.delete
  jar.set = (...a) => { events.push(`set ${a[0]}`); return origSet(...a) }
  jar.delete = n => { events.push(`delete ${n}`); return origDelete(n) }
  const tasks = []
  const next = await mod.finishLinkSignIn({
    admin: db.admin, cookieStore: jar, user, redirect,
    later: task => { events.push('later'); tasks.push(task) },
  })
  return { next, events, tasks, db, sent, jar }
}

test('a new account that finishes a link goes to onboarding with its source, and the bookkeeping waits', async () => {
  const { REFERRAL_COOKIE } = load('lib/referral-code.ts', {})
  const { ONBOARDING_LEAD_COOKIE } = attributionLib
  const user = linkUser({ metadata: { attribution: { source: 'chatgpt.com', landing: '/for/tiktok-creators' } } })
  const r = await finish({ user, onboarded: false, redirect: '/compose', cookies: { [REFERRAL_COOKIE]: 'pat10' } })

  assert.equal(r.next, '/onboarding', 'onboarding first, whatever the link said')
  // Before the hand-off: the two reads, the newsletter's "nobody asked, so no", and every cookie change.
  assert.deepEqual(r.db.kinds(), ['workspaces.select', 'profiles.select', 'user_settings.upsert'])
  const laterAt = r.events.indexOf('later')
  assert.equal(laterAt, r.events.length - 1, 'after() is handed the bookkeeping last')
  assert.ok(r.events.includes(`set ${ONBOARDING_LEAD_COOKIE}`))
  assert.ok(r.events.includes(`delete ${REFERRAL_COOKIE}`))

  // The bookkeeping itself: the referral, the signup and welcome, the login count.
  assert.equal(r.tasks.length, 1)
  await r.tasks[0]()
  const kinds = r.db.kinds().slice(3)
  assert.ok(kinds.includes('usage_events.insert'), 'signup_completed recorded')
  assert.ok(kinds.includes('rpc:increment_login_count'))
  assert.equal(r.sent.length, 1, 'the welcome emails start')
})

test('a returning person who finished onboarding goes where the link said, if it is a path here', async () => {
  const user = linkUser({ minutes: 60 * 24 * 30 })
  // Signed up from a free tool or a guide: back to it, setup waits (lib/account-first.ts).
  for (const back of ['/clips', '/tools/quote-card', '/guides#downloads']) assert.equal((await finish({ user, onboarded: false, redirect: back })).next, back)
  for (const other of ['/compose', '//evil.example', '/dashboard']) assert.equal((await finish({ user, onboarded: false, redirect: other })).next, '/onboarding')

  let r = await finish({ user, onboarded: true, redirect: '/tiktok/studio' })
  assert.equal(r.next, '/tiktok/studio')
  assert.ok(!r.events.some(e => e.startsWith('set ')), 'no first sign-in cookies for a returning account')
  await r.tasks[0]()
  assert.deepEqual(r.db.kinds().slice(2), ['rpc:increment_login_count'])
  assert.equal(r.sent.length, 0)

  for (const redirect of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', null, '']) {
    r = await finish({ user, onboarded: true, redirect })
    assert.equal(r.next, '/dashboard', JSON.stringify(redirect))
  }
})

test('only a yes subscribes: the box carried past Google is recorded, and silence is a no', async () => {
  const { NEWSLETTER_COOKIE } = newAccount
  const user = linkUser()
  for (const [value, saved] of [['no', false], ['yes', true]]) {
    const r = await finish({ user, onboarded: false, cookies: { [NEWSLETTER_COOKIE]: value } })
    // Written with the two reads, before the redirect: setup shows the box next.
    assert.deepEqual(r.db.kinds(), ['workspaces.select', 'profiles.select', 'user_settings.upsert'])
    assert.deepEqual(r.db.row(2), { user_id: user.id, iris_opt_in: saved })
    assert.deepEqual(r.db.opts(2), { onConflict: 'user_id' })
    assert.ok(r.events.includes(`delete ${NEWSLETTER_COOKIE}`), 'spent once')
    assert.equal(r.events.indexOf('later'), r.events.length - 1)
  }
  const now = new Date().toISOString()
  // A new Google account from /login was never asked, and the column says yes by itself.
  const fresh = await finish({ user: { ...user, created_at: now, user_metadata: {} }, onboarded: false })
  assert.deepEqual(fresh.db.row(2), { user_id: user.id, iris_opt_in: false })
  // The email form's answer is on the account, and someone returning is left as they are.
  const asked = await finish({ user: { ...user, created_at: now, user_metadata: { newsletter_opted_in: true } }, onboarded: false })
  assert.ok(!asked.db.kinds().includes('user_settings.upsert'))
  const old = '2026-06-01T00:00:00Z'
  const back = await finish({ user: { ...user, created_at: old, email_confirmed_at: old, user_metadata: {} }, onboarded: true })
  assert.ok(!back.db.kinds().includes('user_settings.upsert'))
})

test('wiring: the box starts empty, rides past Google, and the email form forgets an old answer', () => {
  const page = read('app/signup/page.tsx')
  assert.match(page, /\[newsletterOptIn, setNewsletterOptIn\] = useState\(false\)/)
  const google = page.slice(page.indexOf('const handleGoogleSignup'), page.indexOf('const passwordStrength'))
  const terms = google.indexOf('if (!tosAccepted)')
  const carry = google.indexOf('setNewsletterCookie(newsletterOptIn)')
  assert.ok(terms > -1 && carry > terms && carry < google.indexOf('signInWithOAuth('))
  const email = page.slice(page.indexOf('const handleSignup'), page.indexOf('supabase.auth.signUp('))
  assert.match(email, /setNewsletterCookie\(null\)/)
})

test('only a path on this site is a redirect, and only Supabase\'s email link types are accepted', () => {
  const { safeRedirectPath, linkOtpType, failedLinkPath } = newAccount
  assert.equal(safeRedirectPath('/compose?draft=1'), '/compose?draft=1')
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', '/\n/evil.example', 'compose', '', null, undefined]) {
    assert.equal(safeRedirectPath(bad), null, JSON.stringify(bad))
  }

  for (const ok of ['email', 'signup', 'magiclink', 'recovery']) assert.equal(linkOtpType(ok), ok)
  for (const bad of ['invite', 'email_change', 'sms', '', null]) assert.equal(linkOtpType(bad), null, String(bad))

  // A token hash that didn't sign anyone in reads as a failed link.
  assert.equal(failedLinkPath(new URLSearchParams('token_hash=abc&type=email')), '/login?link=failed')
  assert.equal(failedLinkPath(new URLSearchParams('token_hash=abc&type=nonsense')), '/login?link=failed')
})

test('wiring: the confirm route checks the token on the server and finishes like the callback', () => {
  const src = read('app/auth/confirm/route.ts')
  assert.match(src, /import \{ NextResponse, after \} from 'next\/server'/)
  assert.match(src, /import \{ failedLinkPath, linkOtpType, linkRedirect \} from '@\/lib\/new-account'/)
  assert.match(src, /const type = linkOtpType\(requestUrl\.searchParams\.get\('type'\)\)/)
  assert.match(src, /await supabase\.auth\.verifyOtp\(\{ type, token_hash: tokenHash \}\)/)
  assert.match(src, /const user = data\.session \? data\.user : null/)
  assert.match(src, /if \(type === 'recovery'\) return NextResponse\.redirect\(new URL\('\/reset-password', requestUrl\.origin\)\)/)
  assert.match(src, /await finishLinkSignIn\(\{\s*admin,\s*cookieStore,\s*user,\s*redirect: linkRedirect\(requestUrl\.searchParams\),\s*later: after,\s*\}\)/)
  assert.match(src, /return NextResponse\.redirect\(new URL\(failedLinkPath\(requestUrl\.searchParams\), requestUrl\.origin\)\)/)
  // Every wait: the cookie store, the token check and the finish.
  assert.equal((src.match(/\bawait\b/g) ?? []).length, 3)
  for (const table of ['user_settings', 'referral_conversions', 'usage_events', 'workspaces', 'profiles']) {
    assert.doesNotMatch(src, new RegExp(`from\\('${table}'\\)`), table)
  }
})

test('wiring: the callback waits for the exchange and the shared finish, then redirects', () => {
  const src = read('app/auth/callback/route.ts')
  assert.match(src, /import \{ NextResponse, after \} from 'next\/server'/)
  assert.match(src, /import \{ finishLinkSignIn \} from '@\/lib\/sign-in'/)

  const start = src.indexOf('exchangeCodeForSession(code)')
  const end = src.indexOf('return NextResponse.redirect(new URL(next, requestUrl.origin))')
  assert.ok(start > 0 && end > start)
  const between = src.slice(start, end)
  assert.equal((between.match(/\bawait\b/g) ?? []).length, 1, 'the only wait after the exchange is the shared finish')
  assert.match(between, /await finishLinkSignIn\(\{\s*admin,\s*cookieStore,\s*user: session\.user,\s*redirect: requestUrl\.searchParams\.get\('redirect'\),\s*later: after,\s*\}\)/)

  // No session: the sign-in page is told why (failedLinkPath).
  assert.match(src, /exchangeErrorCode = exchangeError\.code/)
  assert.match(src, /return NextResponse\.redirect\(new URL\(failedLinkPath\(requestUrl\.searchParams, exchangeErrorCode\), requestUrl\.origin\)\)/)
  assert.doesNotMatch(src, /new URL\('\/login', requestUrl\.origin\)/, 'no bare /login any more')

  // The bookkeeping lives in lib/sign-in.ts, not in front of the redirect.
  for (const table of ['user_settings', 'referral_conversions', 'usage_events', 'workspaces', 'profiles']) {
    assert.doesNotMatch(src, new RegExp(`from\\('${table}'\\)`), table)
  }
  assert.doesNotMatch(src, /increment_login_count|inngest|recordFunnel/)

  // The shared finish: two reads side by side, cookies before after(), never a raw redirect.
  const lib = read('lib/sign-in.ts')
  const fn = lib.slice(lib.indexOf('export async function finishLinkSignIn'), lib.indexOf('export async function ensurePersonalWorkspace'))
  assert.equal((fn.match(/\bawait\b/g) ?? []).length, 1, 'one wait: the Promise.all')
  // With the service role: before the 2FA code, the person's own session reads nothing (lib/mfa.ts).
  assert.match(fn, /await Promise\.all\(\[\s*ensurePersonalWorkspace\(admin, user\.id\),\s*admin\.from\('profiles'\)/)
  assert.match(fn, /later\(\(\) => recordSignIn\(admin, user, \{ isNewAccount, attribution, refCode \}\)\)/)
  assert.match(fn, /const back = safeRedirectPath\(args\.redirect\)/)
  assert.match(fn, /return back \?\? '\/dashboard'/)
})

test("an email link keeps where the person was headed, from the template's redirect_to", () => {
  const { linkRedirect } = newAccount
  const q = s => new URLSearchParams(s)
  const outer = encodeURIComponent('https://socialmate.studio/auth/callback?redirect=%2Fpricing%3Fcode%3DX')
  assert.equal(linkRedirect(q(`token_hash=t&type=email&redirect_to=${outer}`)), '/pricing?code=X')
  assert.equal(linkRedirect(q('redirect=%2Ftiktok%2Fstudio&redirect_to=x')), '/tiktok/studio', 'a direct redirect wins')
  assert.equal(linkRedirect(q(`redirect_to=${encodeURIComponent('https://socialmate.studio/auth/callback')}`)), null)
  assert.equal(linkRedirect(q(`redirect_to=${encodeURIComponent('https://x.com/a?redirect=%2F%2Fevil.com')}`)), null, 'never off this site')
  assert.equal(linkRedirect(q('redirect_to=not a url')), null)
  assert.equal(linkRedirect(q('')), null, 'an empty RedirectTo')
  const route = readFileSync(join(root, 'app/auth/confirm/route.ts'), 'utf8')
  assert.match(route, /redirect: linkRedirect\(requestUrl\.searchParams\)/)
})
