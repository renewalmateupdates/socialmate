#!/usr/bin/env node
/**
 * Tests for lib/signup-check.ts, the daily signup check
 * (lib/inngest-signup-check.ts): every outside account that could first be
 * signed in to during the previous day should have its signup recorded.
 *
 * On Nov 29, 2026 a diff of auth users against funnel_signup_completed, run by
 * hand, found 12 of 34 email signups never recorded (#864) and Google signups
 * whose session never started (#869). This runs that diff every day.
 *
 * It also checks what a recorded signup's first sign-in left behind (the
 * welcome flag, the saved source, a newsletter opt-out), which a u/Total-
 * Reasonable Reddit comment asked for on Nov 29 and a 45-day replay over
 * production (Dec 1, 2026) showed clean: 74 recorded signups, 0 flagged.
 *
 *   node scripts/test-signup-check.mjs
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

const mod = { exports: {} }
new Function('module', 'exports', 'require', ts.transpileModule(read('lib/signup-check.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(mod, mod.exports, require)
const {
  GRACE_MS, signupCheckWindow, usableSince, signupCheckCandidates, classifySignups, signupCheckEmail,
  eventHasSource, followUpsFrom, missingSteps,
} = mod.exports

const HOUR = 3_600_000
const DAY = 24 * HOUR
// The cron fires at 10:15 UTC.
const RUN = Date.parse('2026-12-01T10:15:00Z')
const APP = 'https://socialmate.studio'
const iso = ms => new Date(ms).toISOString()
const noneInternal = () => false

function user(id, over = {}) {
  return {
    id,
    email: `${id}@example.com`,
    created_at: iso(RUN - 5 * HOUR),
    email_confirmed_at: iso(RUN - 4 * HOUR),
    last_sign_in_at: iso(RUN - 4 * HOUR),
    app_metadata: { provider: 'email' },
    ...over,
  }
}

/** A direct visitor's first sign-in with every step done: nothing to flag. */
const finished = (over = {}) => ({ welcomeFlag: true, sourceOnEvent: false, sourceSaved: false, newsletterStored: null, ...over })
/** The `recorded` argument for accounts whose first sign-in finished. */
const ok = (...ids) => new Map(ids.map(id => [id, finished()]))

test('runs a day apart check windows that meet exactly', () => {
  const today = signupCheckWindow(RUN)
  assert.equal(GRACE_MS, 2 * HOUR)
  assert.equal(today.to, Date.parse('2026-12-01T08:00:00Z'), 'two hours before the start of the hour')
  assert.equal(today.to - today.from, DAY)
  assert.equal(signupCheckWindow(RUN + DAY).from, today.to)
  // A late start or a retry within the hour checks the same accounts.
  assert.deepEqual(signupCheckWindow(RUN + 40 * 60_000), today)
  assert.deepEqual(signupCheckWindow(RUN - 15 * 60_000), today)
})

test('an account counts from when it could first be signed in to', () => {
  assert.equal(usableSince(user('a')), RUN - 4 * HOUR, 'an email account: when it confirmed')
  assert.equal(usableSince(user('b', { email_confirmed_at: null })), null, 'nobody can sign in to an unconfirmed email account')
  assert.equal(usableSince(user('c', { email_confirmed_at: null, app_metadata: {} })), null, 'no provider means email')
  assert.equal(usableSince(user('d', { email_confirmed_at: undefined, app_metadata: null })), null)
  assert.equal(
    usableSince(user('e', { email_confirmed_at: null, app_metadata: { provider: 'google' } })),
    RUN - 5 * HOUR,
    'Google: when it was created',
  )
})

test('only outside accounts in the window are checked', () => {
  const { from, to } = signupCheckWindow(RUN)
  const users = [
    user('in'),
    user('internal', { email: 'admin@internal.test' }),
    user('unconfirmed', { email_confirmed_at: null }),
    user('in-the-grace-period', { email_confirmed_at: iso(to + 60_000) }),
    user('yesterdays', { email_confirmed_at: iso(from) }),
    user('at-the-end', { email_confirmed_at: iso(to) }),
    user('signed-up-long-ago-confirmed-now', { created_at: iso(RUN - 40 * DAY), email_confirmed_at: iso(RUN - 6 * HOUR) }),
    user('google', { email_confirmed_at: null, created_at: iso(RUN - 10 * HOUR), app_metadata: { provider: 'google' } }),
  ]
  const isInternal = email => email === 'admin@internal.test'
  assert.deepEqual(
    signupCheckCandidates(users, isInternal, RUN).map(u => u.id),
    ['in', 'at-the-end', 'signed-up-long-ago-confirmed-now', 'google'],
  )
})

test('every account is checked by exactly one daily run', () => {
  const runs = [0, 1, 2, 3].map(d => RUN + d * DAY + Math.floor(Math.random() * 40) * 60_000)
  const from = signupCheckWindow(runs[0]).from
  const to = signupCheckWindow(runs[runs.length - 1]).to
  for (let i = 0; i < 500; i++) {
    const at = from + 1 + Math.floor(Math.random() * (to - from))
    const u = user(`u${i}`, { email_confirmed_at: iso(at) })
    const hits = runs.filter(r => signupCheckCandidates([u], noneInternal, r).length === 1).length
    assert.equal(hits, 1, iso(at))
  }
})

test('signed in with no record, and never signed in, are flagged apart', () => {
  const r = classifySignups([
    user('recorded'),
    user('skipped'), // signed in, no event: how the other-browser confirmations looked (#864)
    user('no-session', { last_sign_in_at: null, app_metadata: { provider: 'google' } }), // #869's shape
  ], ok('recorded'), RUN)
  assert.equal(r.checked, 3)
  assert.equal(r.recorded, 1)
  assert.deepEqual(r.incomplete, [])
  assert.deepEqual(r.notRecorded, [{ id: 'skipped', provider: 'email', usableAt: iso(RUN - 4 * HOUR) }])
  assert.deepEqual(r.neverSignedIn.map(f => [f.id, f.provider]), [['no-session', 'google']])
  assert.deepEqual(r.window, { from: '2026-11-30T08:00:00.000Z', to: '2026-12-01T08:00:00.000Z' })
  // Inngest stores what a step returns: no email address may be in it.
  assert.doesNotMatch(JSON.stringify(r), /@/)
})

test('the email comes only when something is off, with links and no addresses', () => {
  assert.equal(signupCheckEmail(classifySignups([], new Map(), RUN), APP), null)
  assert.equal(signupCheckEmail(classifySignups([user('ok')], ok('ok'), RUN), APP), null)

  const mail = signupCheckEmail(classifySignups(
    [user('a1'), user('b2', { last_sign_in_at: null }), user('c3')],
    ok('c3'),
    RUN,
  ), APP)
  assert.equal(mail.subject, 'Signup check: 2 new accounts with no signup record')
  assert.match(mail.html, /found 2 of the 3 new accounts/)
  assert.match(mail.html, /href="https:\/\/socialmate\.studio\/admin\/users\/a1"/)
  assert.match(mail.html, /href="https:\/\/socialmate\.studio\/admin\/users\/b2"/)
  assert.doesNotMatch(mail.html, /admin\/users\/c3/)
  assert.match(mail.html, /Signed in, but never recorded/)
  assert.match(mail.html, /Never signed in at all/)
  assert.doesNotMatch(mail.html, /example\.com/)

  const one = signupCheckEmail(classifySignups([user('x9', { app_metadata: { provider: '<b>' } })], new Map(), RUN), APP)
  assert.equal(one.subject, 'Signup check: 1 new account with no signup record')
  assert.match(one.html, /&lt;b&gt; account/)
  assert.doesNotMatch(one.html, /Never signed in at all/)
  assert.doesNotMatch(one.html, /later first sign-in step/, 'no follow-up section when every recorded signup finished')
})

test('what a first sign-in leaves behind is read from the event and the settings row', () => {
  assert.equal(eventHasSource({ provider: 'google', landing: '/for/authors', utm_source: 'chatgpt.com' }), true)
  assert.equal(eventHasSource({ provider: 'email', referrer_host: 'www.google.com' }), true)
  // A direct visitor, or a landing page alone: lib/sign-in.ts saves nothing for it.
  assert.equal(eventHasSource({ provider: 'email', landing: '/pricing' }), false)
  assert.equal(eventHasSource({}), false)
  assert.equal(eventHasSource(null), false)
  assert.equal(eventHasSource('chatgpt.com'), false)

  assert.deepEqual(followUpsFrom(true, {
    welcome_email_sent: true, iris_opt_in: false, signup_source: 'chatgpt.com', signup_medium: null,
  }), { welcomeFlag: true, sourceOnEvent: true, sourceSaved: true, newsletterStored: false })
  // Any one of the four signup_* columns counts as a saved source.
  for (const col of ['signup_source', 'signup_medium', 'signup_campaign', 'signup_referrer']) {
    assert.equal(followUpsFrom(true, { [col]: 'x' }).sourceSaved, true, col)
  }
  // No settings row at all reads as nothing left behind, never as a crash.
  assert.deepEqual(followUpsFrom(false, null), { welcomeFlag: false, sourceOnEvent: false, sourceSaved: false, newsletterStored: null })
  assert.deepEqual(followUpsFrom(true, undefined), { welcomeFlag: false, sourceOnEvent: true, sourceSaved: false, newsletterStored: null })
  // The flag must be exactly true: a string or a number is not the code's write.
  assert.equal(followUpsFrom(false, { welcome_email_sent: 'true' }).welcomeFlag, false)
})

test('a recorded signup is flagged for the later step it is missing, and only that', () => {
  const r = classifySignups([
    user('clean'),
    user('no-welcome'),
    user('no-source'),
    user('declined-still-in', { newsletter_choice: false }),
    user('everything', { app_metadata: { provider: 'google' }, newsletter_choice: false }),
  ], new Map([
    ['clean', finished({ sourceOnEvent: true, sourceSaved: true })],
    ['no-welcome', finished({ welcomeFlag: false })],
    ['no-source', finished({ sourceOnEvent: true, sourceSaved: false })],
    ['declined-still-in', finished({ newsletterStored: true })],
    ['everything', finished({ welcomeFlag: false, sourceOnEvent: true, newsletterStored: null })],
  ]), RUN)
  assert.equal(r.recorded, 5, 'an incomplete signup is still a recorded one')
  assert.deepEqual(r.notRecorded, [])
  assert.deepEqual(r.neverSignedIn, [])
  assert.deepEqual(r.incomplete.map(f => [f.id, f.provider, f.missing]), [
    ['no-welcome', 'email', ['welcome']],
    ['no-source', 'email', ['source']],
    ['declined-still-in', 'email', ['newsletter']],
    ['everything', 'google', ['welcome', 'source', 'newsletter']],
  ])
  assert.equal(r.incomplete[0].usableAt, iso(RUN - 4 * HOUR))
  assert.doesNotMatch(JSON.stringify(r), /@/, 'findings carry ids, never addresses')
})

test('a missing step is only flagged where the signup says it should exist', () => {
  const u = (choice) => user('x', { newsletter_choice: choice })
  // A direct visitor: no source on the event, so none is expected to be saved.
  assert.deepEqual(missingSteps(u(null), finished({ sourceOnEvent: false, sourceSaved: false })), [])
  // Newsletter: only someone who unticked the box and is not stored as opted out.
  assert.deepEqual(missingSteps(u(false), finished({ newsletterStored: false })), [], 'declined and stored as declined')
  assert.deepEqual(missingSteps(u(false), finished({ newsletterStored: null })), ['newsletter'], 'declined, never saved: the next bulk email would reach them')
  assert.deepEqual(missingSteps(u(false), finished({ newsletterStored: true })), ['newsletter'])
  assert.deepEqual(missingSteps(u(true), finished({ newsletterStored: null })), [], 'ticked the box: the default already includes them')
  assert.deepEqual(missingSteps(u(true), finished({ newsletterStored: false })), [], 'ticked it, turned it off later: safe')
  assert.deepEqual(missingSteps(u(null), finished({ newsletterStored: null })), [], 'Google never shows the box')
  assert.deepEqual(missingSteps(user('y'), finished()), [], 'no newsletter_choice field at all')
})

test('the email names what is missing for each account, and says what to do about a lost opt-out', () => {
  const r = classifySignups([
    user('n1', { newsletter_choice: false }),
    user('w2', { app_metadata: { provider: 'google' } }),
    user('r3', { last_sign_in_at: null }),
    user('ok4'),
  ], new Map([
    ['n1', finished({ welcomeFlag: false, newsletterStored: null })],
    ['w2', finished({ welcomeFlag: false })],
    ['ok4', finished()],
  ]), RUN)
  const mail = signupCheckEmail(r, APP)
  assert.equal(mail.subject, 'Signup check: 3 new accounts with a first sign-in problem')
  assert.match(mail.html, /found 3 of the 4 new accounts with a problem: 1 with no signup record, 2 with a later first sign-in step missing/)
  assert.match(mail.html, /Recorded, but a later first sign-in step left nothing behind/)
  assert.match(mail.html, /before any bulk email goes out/)
  assert.match(mail.html, /email account, usable since [^<]*, missing the welcome flag \(the welcome emails may not have started\); their newsletter opt-out \(they unticked the box at signup, and a bulk email would still reach them\): <a href="https:\/\/socialmate\.studio\/admin\/users\/n1">open it<\/a>/)
  assert.match(mail.html, /google account, usable since [^<]*, missing the welcome flag[^;]*: <a href="https:\/\/socialmate\.studio\/admin\/users\/w2">/)
  assert.match(mail.html, /Never signed in at all/, 'the other two sections still come with it')
  assert.doesNotMatch(mail.html, /admin\/users\/ok4/)
  assert.doesNotMatch(mail.html, /example\.com/)

  // Only follow-up problems: the subject and lead say so, and no "no signup record" section appears.
  const only = signupCheckEmail(classifySignups([user('s5')], new Map([['s5', finished({ sourceOnEvent: true })]]), RUN), APP)
  assert.equal(only.subject, 'Signup check: 1 new account with a first sign-in problem')
  assert.match(only.html, /found 1 of the 1 new account with a problem: 1 with a later first sign-in step missing\./)
  assert.doesNotMatch(only.html, /with no signup record/)
  assert.match(only.html, /missing the saved source \(the signup event has one, their settings do not\)/)
  assert.doesNotMatch(only.html, /Signed in, but never recorded|Never signed in at all/)
})

test('wiring: the daily job reads both sources, fails loudly and is registered', () => {
  const job = read('lib/inngest-signup-check.ts')
  assert.match(job, /from '@\/lib\/signup-check'/)
  assert.match(job, /auth\.admin\.listUsers\(/)
  assert.match(job, /signupCheckCandidates\(users, isInternalEmail, now\)/)
  assert.match(job, /\.eq\('event_type', 'funnel_signup_completed'\)/)
  // The event's metadata says whether a source was expected; the settings row says whether one was saved.
  assert.match(job, /\.select\('user_id, metadata'\)/)
  assert.match(job, /\.from\('user_settings'\)\s*\.select\('user_id, welcome_email_sent, iris_opt_in, signup_source, signup_medium, signup_campaign, signup_referrer'\)/)
  assert.match(job, /newsletter_choice: typeof u\.user_metadata\?\.newsletter_opted_in === 'boolean'/)
  // A failed read throws, so it can't pass for a day where every signup was recorded.
  assert.equal((job.match(/if \(error\) throw/g) ?? []).length, 3)
  assert.match(job, /user settings read failed/)
  // What the step returns is the classifier's result (ids only), never the user list.
  assert.match(job, /return classifySignups\(candidates, recorded, now\)/)
  assert.match(job, /sendMailOrThrow\(/)
  assert.match(job, /cron: '\d+ \d+ \* \* \*'/, 'once a day (no sub-daily crons on the Inngest budget)')

  // A clean day sends nothing, so the last step leaves proof that it ran.
  assert.ok(job.indexOf("step.run('heartbeat'") > job.indexOf("step.run('alert-admin'"))
  assert.match(job, /recordJobRan\(db, data\[0\]\.id, 'daily-signup-check'/)

  const route = read('app/api/inngest/route.ts')
  assert.match(route, /import \{ dailySignupCheck \} from '@\/lib\/inngest-signup-check'/)
  assert.match(route, /functions: \[[\s\S]*\bdailySignupCheck,[\s\S]*\]/)

  // The event it looks for is the one the first sign-in records.
  assert.match(read('lib/sign-in.ts'), /recordFunnel\(admin, user\.id, 'signup_completed'/)
  assert.match(read('lib/usage.ts'), /`funnel_\$\{event\}`/)
})
