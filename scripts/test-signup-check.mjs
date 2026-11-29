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
const { GRACE_MS, signupCheckWindow, usableSince, signupCheckCandidates, classifySignups, signupCheckEmail } = mod.exports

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
  ], new Set(['recorded']), RUN)
  assert.equal(r.checked, 3)
  assert.equal(r.recorded, 1)
  assert.deepEqual(r.notRecorded, [{ id: 'skipped', provider: 'email', usableAt: iso(RUN - 4 * HOUR) }])
  assert.deepEqual(r.neverSignedIn.map(f => [f.id, f.provider]), [['no-session', 'google']])
  assert.deepEqual(r.window, { from: '2026-11-30T08:00:00.000Z', to: '2026-12-01T08:00:00.000Z' })
  // Inngest stores what a step returns: no email address may be in it.
  assert.doesNotMatch(JSON.stringify(r), /@/)
})

test('the email comes only when something is off, with links and no addresses', () => {
  assert.equal(signupCheckEmail(classifySignups([], new Set(), RUN), APP), null)
  assert.equal(signupCheckEmail(classifySignups([user('ok')], new Set(['ok']), RUN), APP), null)

  const mail = signupCheckEmail(classifySignups(
    [user('a1'), user('b2', { last_sign_in_at: null }), user('c3')],
    new Set(['c3']),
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

  const one = signupCheckEmail(classifySignups([user('x9', { app_metadata: { provider: '<b>' } })], new Set(), RUN), APP)
  assert.equal(one.subject, 'Signup check: 1 new account with no signup record')
  assert.match(one.html, /&lt;b&gt; account/)
  assert.doesNotMatch(one.html, /Never signed in at all/)
})

test('wiring: the daily job reads both sources, fails loudly and is registered', () => {
  const job = read('lib/inngest-signup-check.ts')
  assert.match(job, /from '@\/lib\/signup-check'/)
  assert.match(job, /auth\.admin\.listUsers\(/)
  assert.match(job, /signupCheckCandidates\(users, isInternalEmail, now\)/)
  assert.match(job, /\.eq\('event_type', 'funnel_signup_completed'\)/)
  // A failed read throws, so it can't pass for a day where every signup was recorded.
  assert.equal((job.match(/if \(error\) throw/g) ?? []).length, 2)
  // What the step returns is the classifier's result (ids only), never the user list.
  assert.match(job, /return classifySignups\(candidates, recorded, now\)/)
  assert.match(job, /sendMailOrThrow\(/)
  assert.match(job, /cron: '\d+ \d+ \* \* \*'/, 'once a day (no sub-daily crons on the Inngest budget)')

  const route = read('app/api/inngest/route.ts')
  assert.match(route, /import \{ dailySignupCheck \} from '@\/lib\/inngest-signup-check'/)
  assert.match(route, /functions: \[[\s\S]*\bdailySignupCheck,[\s\S]*\]/)

  // The event it looks for is the one the first sign-in records.
  assert.match(read('lib/sign-in.ts'), /recordFunnel\(admin, user\.id, 'signup_completed'/)
  assert.match(read('lib/usage.ts'), /`funnel_\$\{event\}`/)
})
