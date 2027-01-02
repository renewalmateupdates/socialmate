#!/usr/bin/env node
/**
 * A partner invite, from the email to a code that earns (Jan 1, 2027). Five of the
 * first six invites went nowhere, and a real one was about to. Runs the real routes.
 *
 *   node scripts/test-partner-invite.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const read = p => readFileSync(join(repoRoot, p), 'utf8')
const ADMIN = { id: 'admin', email: 'socialmatehq@gmail.com' }, MEM = { id: 'mem', email: 'perks@example.com' }, SITE = 'https://socialmate.studio'
process.env.NEXT_PUBLIC_APP_URL = SITE

function world({ coupons = [{ id: 'c1', code: 'FWE50', affiliate_id: null }], refuse = false } = {}) {
  const db = fakeDb({ affiliate_profiles: [], affiliates: [], affiliate_invites: [], coupons, usage_events: [], user_settings: [] })
  const from = db.from
  db.from = t => { const q = from(t); if (t !== 'affiliate_invites') return q; const ins = q.insert; q.insert = r => ins({ token: `tok${db.tables.affiliate_invites.length + 1}`, ...r }); q.gt ??= (k, v) => q.gte(k, v); return q }
  const mail = []; let user = null
  const send = async m => { mail.push(m); return refuse ? { error: { message: 'over the limit' } } : { error: null } }
  const route = f => loadWith(f, {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }), redirect: u => ({ status: 307, to: String(u) }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) },
    '@supabase/ssr': { createServerClient: () => db }, '@supabase/supabase-js': { createClient: () => db },
    resend: { Resend: class { emails = { send } } }, stripe: { __esModule: true, default: class {} },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/mail': { REPLY_TO: 'r@example.com', logIfRejected: async (_l, p) => p, sendMail: send },
  }, { console: { ...console, warn() {}, error() {} } })
  const call = (who, f, method, body, path = '/') => { user = who; return route(f)[method]({ url: SITE + path, json: async () => body }) }
  return { db, mail, invite: (email, code, who = ADMIN) => call(who, 'app/api/partners/invite/route.ts', 'POST', { email, code }), step: (who, body) => call(who, 'app/api/partners/onboarding/route.ts', 'POST', body), respond: (method, body, path) => call(null, 'app/api/partners/invite-respond/route.ts', method, body, path) }
}
const finish = async (w, who, token) => { for (const body of [{ step: 'tos', token }, { step: 'profile', full_name: 'FWE' }, { step: 'complete' }]) { const r = await w.step(who, body); if (r.status !== 200) return r } return { status: 200 } }

test('an invite with a code: sign up, agree, and the code is theirs', async () => {
  const w = world()
  assert.equal((await w.invite('Perks@Example.com', 'fwe50')).status, 200)
  assert.match(w.mail[0].html, /partners\?token=tok1/)
  assert.equal((await finish(w, MEM, 'tok1')).status, 200)
  const [partner] = w.db.tables.affiliates, [profile] = w.db.tables.affiliate_profiles
  assert.deepEqual([partner.user_id, partner.status, profile.status, profile.tos_agreed, profile.onboarding_completed], ['mem', 'active', 'active', true, true])
  assert.equal(w.db.tables.coupons[0].affiliate_id, partner.id)
  assert.equal(w.db.tables.affiliate_invites[0].status, 'accepted')
  assert.ok(w.mail.some(m => m.to === ADMIN.email && /finished signing up/.test(m.subject)))
})

test('no invite, a used one or an old one opens nothing', async () => {
  const w = world()
  assert.equal((await w.step(MEM, { step: 'tos' })).status, 404)
  await w.invite('a@example.com')
  await finish(w, MEM, 'tok1')
  assert.equal((await w.step({ id: 'two', email: 'two@example.com' }, { step: 'tos', token: 'tok1' })).status, 400)
  await w.invite('b@example.com'); w.db.tables.affiliate_invites.at(-1).expires_at = '2026-01-01T00:00:00Z'
  assert.equal((await w.step({ id: 'two', email: 'two@example.com' }, { step: 'tos', token: 'tok2' })).status, 400)
  assert.equal((await w.invite('c@example.com', null, MEM)).status, 403)
})

test('nobody is a partner without agreeing', async () => {
  const w = world(); await w.invite('a@example.com', 'FWE50')
  w.db.tables.affiliate_profiles.push({ id: 'p', user_id: 'mem', email: 'a@example.com', status: 'pending', invite_token: 'tok1' })
  assert.equal((await w.step(MEM, { step: 'complete' })).status, 400)
  assert.equal(w.db.tables.affiliates.length, 0); assert.equal(w.db.tables.coupons[0].affiliate_id, null)
})

test('a code that is missing or taken stops the invite, and a refused email is said', async () => {
  const w = world({ coupons: [{ id: 'c1', code: 'FWE50', affiliate_id: 'other' }] })
  assert.match((await w.invite('a@example.com', 'FWE50')).body.error, /already belongs/)
  assert.match((await w.invite('a@example.com', 'NOPE')).body.error, /no code/)
  assert.equal(w.mail.length, 0); assert.equal(w.db.tables.affiliate_invites.length, 0)
  assert.equal((await world({ refuse: true }).invite('a@example.com')).status, 502)
})

test('opening "No thanks" declines nothing; pressing the button does, once', async () => {
  const w = world(); await w.invite('a@example.com')
  assert.match(w.mail[0].html, /partners\/declined\?token=tok1/); assert.doesNotMatch(w.mail[0].html, /action=decline/)
  const old = await w.respond('GET', null, '/api/partners/invite-respond?token=tok1&action=decline')
  assert.equal(old.to, `${SITE}/partners/declined?token=tok1`); assert.equal(w.db.tables.affiliate_invites[0].status, 'pending')
  await w.respond('POST', { token: 'tok1' }); await w.respond('POST', { token: 'tok1' })
  assert.equal(w.db.tables.affiliate_invites[0].status, 'declined'); assert.equal(w.mail.length, 2)
})

test('the email link, Google and a signed-in visit all end on the agreement with the invite', () => {
  const { linkRedirect } = loadTs(join(repoRoot, 'lib/new-account.ts')), { beforeSetup } = loadTs(join(repoRoot, 'lib/account-first.ts'))
  const want = '/partners/onboarding?token=abc123'
  const link = new URL(`${SITE}/auth/confirm?token_hash=h&type=email&redirect_to=${SITE}/auth/callback?redirect=${encodeURIComponent(want)}`)
  assert.equal(linkRedirect(link.searchParams), want)
  assert.equal(beforeSetup(want), want, 'before the product setup of a new account')
  for (const p of ['/partners/onboardingx', '/partners/dashboard']) assert.equal(beforeSetup(p), null)
  const page = read('app/partners/page.tsx')
  assert.equal(page.split('if (token) { router.push(agreement); return }').length, 3, 'already signed in, and after a password')
  assert.equal(page.split('/auth/callback?redirect=${encodeURIComponent(agreement)}').length, 3, 'Google and the email link')
  assert.match(page, /Check your email/)
  assert.match(read('app/partners/onboarding/page.tsx'), /if \(!json\.profile && !token\)/)
  for (const f of ['app/partners/page.tsx', 'app/partners/access-denied/page.tsx']) assert.doesNotMatch(read(f), /paid plan requirement|active paid subscriber|active Pro or Agency/, f)
})

test('the agreement can be read before joining, and it is the text they agree to', () => {
  for (const f of ['app/partners/onboarding/page.tsx', 'app/partners/agreement/page.tsx']) assert.match(read(f), /import \{ PARTNER_AGREEMENT \} from '@\/lib\/partner-agreement'/, f)
  assert.doesNotMatch(read('app/partners/onboarding/page.tsx'), /\$599/)
})
