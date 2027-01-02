#!/usr/bin/env node
/**
 * Stripe against our books (lib/money-check.ts), the tax form before a payout, and
 * codes that reach a partner whichever box they were typed in (Jan 1, 2027).
 *
 *   node scripts/test-money-check.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const read = p => readFileSync(join(repoRoot, p), 'utf8')
const quiet = { console: { ...console, log() {}, warn() {}, error() {} } }
const { webhookProblems, paidWithoutPlan, putGiveRight, checkMoney, moneyCheckEmail, NEEDED_EVENTS, GIVE_RATE } = loadWith('lib/money-check.ts', {}, quiet)
const { recordCodeUses, recordMissedCommissions } = loadWith('lib/partner-commission-check.ts', {}, quiet)

const PRO = 'price_1U3jSI7OMwDowUuUm0oMEpiT', AGENCY = 'price_1U3jSJ7OMwDowUuUjK3igDLr', NOW = Date.now(), sec = days => Math.floor(NOW / 1000 - days * 86400)
const list = items => { const p = Promise.resolve({ data: items, has_more: false }); p[Symbol.asyncIterator] = async function* () { yield* items }; return p }
const sub = (id, price, user_id) => ({ id, metadata: { user_id }, items: { data: [{ price: { id: price } }] } })
const SITE = 'https://socialmate.studio', HOOK = { url: `${SITE}/api/stripe/webhook`, status: 'enabled', enabled_events: NEEDED_EVENTS }
const stripe = ({ sessions = [], invoices = [], subs = [], hooks = [HOOK], events = [] } = {}) => ({
  checkout: { sessions: { list: () => list(sessions) } }, invoices: { list: () => list(invoices) },
  subscriptions: { list: ({ status }) => list(subs.filter(s => (s.status ?? 'active') === status)) },
  webhookEndpoints: { list: () => list(hooks) }, events: { list: () => list(events) },
})
const invoice = (id, amount, over = {}) => ({ id, amount_paid: amount, created: sec(3), billing_reason: 'subscription_cycle', subscription: sub('s1', PRO, 'ann'), charge: { amount_refunded: 0, disputed: false }, ...over })
const session = (id, over = {}) => ({ id, mode: 'payment', payment_status: 'paid', amount_total: 1000, created: sec(3), metadata: {}, payment_intent: { latest_charge: { amount_refunded: 0, disputed: false } }, ...over })
const give = rows => fakeDb({ sm_give_allocations: rows }, { unique: { sm_give_allocations: ['id'] } })
const booked = db => db.tables.sm_give_allocations.map(r => [r.stripe_session_id, r.give_cents]).sort()

test("SM-Give's share is booked for every payment, at the share its page promises", async () => {
  const db = give([])
  const pay = stripe({
    sessions: [session('cs_give', { metadata: { type: 'donation' } }), session('cs_story', { metadata: { type: 'support' } }), session('cs_old', { success_url: `${SITE}/story?donated=true` }), session('cs_pack', { metadata: { type: 'credit_pack' } }), session('cs_unpaid', { metadata: { type: 'donation' }, payment_status: 'unpaid' })],
    invoices: [invoice('in_1', 800), invoice('in_other', 5000, { subscription: sub('s9', 'price_renewalmate', 'x') }), invoice('in_0', 0)],
  })
  assert.deepEqual(await putGiveRight(db, pay, 0), { payments: 4, booked: 4, lowered: 0, doubled: 0, changedCents: 1000 + 500 + 500 + 16 })
  assert.deepEqual(booked(db), [['cs_give', 1000], ['cs_old', 500], ['cs_story', 500], ['in_1', 16]])
  assert.equal((await putGiveRight(db, pay, 0)).changedCents, 0, 'the next day changes nothing')
  assert.equal(db.tables.sm_give_allocations.length, 4)
})

test('a payment the webhook booked is left alone, under its checkout or its invoice', async () => {
  const db = give([{ id: 'a', stripe_session_id: 'cs_sub', gross_cents: 800, give_cents: 16 }, { id: 'b', stripe_session_id: 'in_2', gross_cents: 800, give_cents: 16 }])
  const pay = stripe({ sessions: [session('cs_sub', { mode: 'subscription', invoice: 'in_1' })], invoices: [invoice('in_1', 800, { billing_reason: 'subscription_create' }), invoice('in_2', 800)] })
  assert.equal((await putGiveRight(db, pay, 0)).changedCents, 0); assert.equal(db.tables.sm_give_allocations.length, 2)
})

test('booked twice becomes once, and a refund lowers the share', async () => {
  const row = (id, key) => ({ id, stripe_session_id: key, gross_cents: 1000, give_cents: 1000, created_at: id })
  const db = give([row('1', 'cs_a'), row('2', 'cs_a'), row('3', 'cs_half'), row('4', 'cs_back')])
  const refunded = n => ({ payment_intent: { latest_charge: { amount_refunded: n, disputed: false } }, metadata: { type: 'donation' } })
  const pay = stripe({ sessions: [session('cs_a', refunded(0)), session('cs_half', refunded(500)), session('cs_back', { ...refunded(0), payment_intent: { latest_charge: { amount_refunded: 0, disputed: true } } }), session('cs_never', refunded(1000))] })
  const r = await putGiveRight(db, pay, 0)
  assert.deepEqual([r.doubled, r.lowered, r.booked], [1, 2, 0])
  assert.deepEqual(booked(db), [['cs_a', 1000], ['cs_back', 0], ['cs_half', 500]])
})

test('someone who pays and has no plan is found; a pass, a gift or another product is not', async () => {
  const db = fakeDb({ user_settings: [{ user_id: 'ann', plan: 'free', stripe_subscription_id: null }, { user_id: 'ben', plan: 'pro', stripe_subscription_id: 's2' }, { user_id: 'cat', plan: 'agency', stripe_subscription_id: 's3' }, { user_id: 'dan', plan: 'pro_annual', stripe_subscription_id: 's4' }, { user_id: 'eve', plan: 'pro', stripe_subscription_id: 's5' }] })
  const subs = [sub('s1', PRO, 'ann'), sub('s2', PRO, 'ben'), sub('s3', PRO, 'cat'), sub('s4', PRO, 'dan'), sub('s5', AGENCY, 'eve'), sub('s6', 'price_renewalmate', 'zed'), sub('s7', PRO, 'gone')]
  assert.deepEqual(await paidWithoutPlan(db, stripe({ subs })), ['s1', 's5', 's7'])
})

test('a broken line from Stripe is said out loud', async () => {
  const say = o => webhookProblems(stripe(o), SITE)
  assert.deepEqual(await say({}), [])
  assert.match((await say({ hooks: [] }))[0], /no working address/)
  assert.match((await say({ hooks: [{ ...HOOK, status: 'disabled' }] }))[0], /no working address/)
  assert.match((await say({ hooks: [{ ...HOOK, url: 'https://old.vercel.app/api/stripe/webhook' }] }))[0], /no working address/)
  assert.match((await say({ hooks: [{ ...HOOK, enabled_events: ['checkout.session.completed'] }] }))[0], /invoice\.payment_succeeded/)
  assert.match((await say({ events: [{ pending_webhooks: 1 }, { pending_webhooks: 0 }] }))[0], /1 of the last 2/)
  for (const t of NEEDED_EVENTS) assert.ok(read('app/api/stripe/webhook/route.ts').includes(`'${t}'`), t)
})

test('a quiet day sends nothing, and what could not be checked is not called fine', async () => {
  const db = fakeDb({ user_settings: [], sm_give_allocations: [] })
  const good = await checkMoney(db, stripe(), SITE); assert.equal(moneyCheckEmail(good), null)
  const down = { ...stripe(), events: { list: () => { throw new Error('down') } } }
  const bad = await checkMoney(db, down, SITE)
  assert.deepEqual(bad.unread, ['whether Stripe reaches us']); assert.match(moneyCheckEmail(bad).subject, /could not finish/)
  assert.match(read('app/api/cron/job-watch/route.ts'), /checkMoney\(/)
})

test('the shares are the ones the Terms, the story page and the partner agreement say', () => {
  const terms = read('app/terms/page.tsx')
  assert.ok(terms.includes(`${GIVE_RATE.subscription * 100}% of all subscription revenue, ${GIVE_RATE.donation * 100}% of donations made on the SM-Give page (/give), ${GIVE_RATE.support * 100}% of contributions made on the story page (/story), 25% of merch profit, and 75% of unclaimed`))
  assert.ok(read('app/story/page.tsx').includes(`${GIVE_RATE.support * 100}% of every donation goes to SM-Give`))
  for (const f of ['app/partners/onboarding/page.tsx', 'lib/emails/affiliateEmails.ts']) assert.match(read(f), /75% to SM-Give/, f)
  assert.match(read('app/api/donations/create/route.ts'), /metadata: \{ type: 'support' \}/)
  assert.doesNotMatch(read('app/api/donations/create/route.ts'), /allow_promotion_codes/)
})

test('a code earns for its partner however it was typed, and from when it was used', async () => {
  const at = new Date(NOW - 3 * 86_400_000).toISOString().slice(0, 16)
  const db = fakeDb({
    coupons: [{ id: 'c1', code: 'FWE50', affiliate_id: 'aff', stripe_promo_id: 'promo_new' }, { id: 'c2', code: 'WELCOME50', affiliate_id: null, stripe_promo_id: 'promo_w' }],
    affiliates: [{ id: 'aff', user_id: 'partner', status: 'active', commission_rate: 0.3, joined_at: new Date(NOW - 9 * 86_400_000).toISOString(), reviewed_at: null }],
    affiliate_profiles: [{ id: 'prof', user_id: 'partner' }], referral_conversions: [], affiliate_conversions: [], user_settings: [],
  }, { unique: { affiliate_conversions: ['id'] } })
  const bought = (id, user_id, promotion_code, coupon_code) => session(id, { mode: 'subscription', metadata: { user_id, ...(coupon_code && { coupon_code }) }, discounts: promotion_code ? [{ promotion_code }] : [] })
  const pay = stripe({
    sessions: [bought('a', 'ann', 'promo_new'), bought('b', 'ben', 'promo_old', 'fwe50'), bought('c', 'cat', 'promo_w'), bought('d', 'dan', null), bought('e', 'partner', 'promo_new')],
    invoices: [invoice('in_ann', 400, { subscription: sub('s', PRO, 'ann') })],
  })
  assert.equal(await recordCodeUses(db, () => pay), 3)
  assert.deepEqual(db.tables.referral_conversions.map(r => [r.referred_user_id, r.affiliate_user_id, r.converted_at.slice(0, 16)]), [['ann', 'partner', at], ['ben', 'partner', at]], 'never themselves')
  const check = await recordMissedCommissions(db, () => pay)
  assert.deepEqual(check.recordedLate, [{ sourceId: 'in_ann', cents: 120 }])
  assert.equal(await recordCodeUses(db, () => pay), 3); assert.equal(db.tables.referral_conversions.length, 2)
})
