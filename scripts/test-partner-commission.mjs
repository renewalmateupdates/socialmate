#!/usr/bin/env node
/**
 * Partner commissions: from a customer's payment to a row in the ledger, once, and
 * a balance that always adds up to the ledger (Dec 24, 2026).
 *
 * The balance used to be a second number, updated after the ledger row. A failure
 * between the two left them apart for good, because the same payment sent again was
 * "already recorded". Now there is only the ledger, so these tests stop the work at
 * every step, send payments twice at once, and check that nothing is lost or doubled.
 * The payouts are in test-partner-payouts.mjs.
 *
 *   node scripts/test-partner-commission.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const quiet = { console: { ...console, log() {}, warn() {}, error() {} } }
const { creditPartnerCommission, invoiceCommissionBase, ledgerRowId, recordCodeReferral } = loadWith('lib/partner-commission.ts', {}, quiet)
const { partnerMoney, partnerFigures, rowIdFor, PAYOUT_HOLD_DAYS } = loadWith('lib/affiliate-balance.ts', {}, quiet)
const { recordMissedCommissions, commissionCheckEmail, COMMISSION_PRICE_IDS, CREDIT_PACK_RATES } = loadWith('lib/partner-commission-check.ts', {}, quiet)
const { countReferrals } = loadWith('lib/referral-stats.ts')

const DAY = 86_400_000
const ago = days => new Date(Date.now() - days * DAY).toISOString()

// What the live tables refuse (docs/sql/AFFILIATE_SQL.md, checked against production Dec 24, 2026).
const EVENT_TYPES = ['signup', 'subscription', 'credit_pack', 'upgrade', 'renewal']
const STATUSES = ['pending', 'holding', 'available', 'paid', 'reversed', 'forfeited']
function refuses(row, profiles) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(row.id)) return `id ${row.id} is not a uuid`
  if (!profiles.some(p => p.id === row.affiliate_id)) return 'affiliate_id is not a partner profile'
  if (!EVENT_TYPES.includes(row.event_type)) return `event_type ${row.event_type}`
  if (!(row.commission_rate >= 0 && row.commission_rate < 10)) return `commission_rate ${row.commission_rate}`
  if (!Number.isInteger(row.amount_cents) || !Number.isInteger(row.commission_cents)) return 'cents must be whole'
  if (!STATUSES.includes(row.status)) return `status ${row.status}`
  return null
}

/** One partner, one customer they referred, and `others` more who pay already. */
function world({ affiliate = {}, referral = {}, profile = true, others = 0 } = {}) {
  const fail = {}
  const referrals = Array.from({ length: others }, (_, i) => ({ id: `other-${i}`, affiliate_user_id: 'partner', referred_user_id: `other-${i}`, status: 'locked', total_earned: 0 }))
  if (referral) referrals.push({ id: 'ref-1', affiliate_user_id: 'partner', referred_user_id: 'buyer', status: 'pending', total_earned: 0, converted_at: ago(10), lock_expires_at: ago(-50), ...referral })
  const db = fakeDb({
    affiliates: [{ id: 'aff-1', user_id: 'partner', status: 'active', active_referral_count: others, commission_rate: 0.3, joined_at: ago(200), reviewed_at: ago(200), ...affiliate }],
    affiliate_profiles: profile ? [{ id: 'prof-1', user_id: 'partner', status: 'active' }] : [],
    referral_conversions: referrals,
    affiliate_conversions: [],
    affiliate_payouts: [],
  }, { fail, unique: { affiliate_conversions: ['id'] } })
  const pay = (sourceId, more = {}, through = db) => creditPartnerCommission(through, { buyerUserId: 'buyer', amountCents: 800, sourceId, kind: 'subscription', ...more })
  const ledger = () => {
    for (const row of db.tables.affiliate_conversions) assert.equal(refuses(row, db.tables.affiliate_profiles), null)
    return db.tables.affiliate_conversions
  }
  return {
    db, fail, pay, ledger,
    money: async () => (await partnerMoney(db, ['prof-1']))('prof-1'),
    partner: () => db.tables.affiliates[0],
    referral: () => db.tables.referral_conversions.find(r => r.id === 'ref-1'),
  }
}

// ── What each payment earns ─────────────────────────────────────────────────

test('a first payment is recorded, and the ledger row is the balance', async () => {
  const w = world()
  assert.deepEqual(await w.pay('in_1'), { becamePaying: true, commissionCents: 240 })
  const [row, ...more] = w.ledger()
  assert.equal(more.length, 0)
  assert.deepEqual([row.affiliate_id, row.referred_user_id, row.stripe_session_id], ['prof-1', 'buyer', 'in_1'])
  assert.deepEqual([row.event_type, row.commission_rate, row.commission_cents, row.status], ['subscription', 0.3, 240, 'holding'])
  assert.deepEqual(await w.money(), { earnedCents: 240, thisYearCents: 240, heldCents: 240, requestedCents: 0, approvedCents: 0, paidOutCents: 0, balanceCents: 0, availableCents: 0 })
  assert.deepEqual([w.referral().status, w.referral().total_earned, w.partner().active_referral_count], ['locked', 2.4, 1])
  assert.ok(!w.db.log.some(c => c.op === 'update' && c.row && ('unpaid_earnings' in c.row || 'total_earnings' in c.row)), 'no second copy of the money')
})

test('every renewal earns again, and one customer stays one referral', async () => {
  const w = world()
  for (const id of ['in_1', 'in_2', 'in_3']) await w.pay(id)
  assert.deepEqual(w.ledger().map(r => r.event_type), ['subscription', 'renewal', 'renewal'])
  assert.equal((await w.money()).earnedCents, 720)
  assert.deepEqual([w.partner().active_referral_count, w.referral().total_earned], [1, 7.2])
})

test('a yearly plan earns on what was paid, without the sales tax', async () => {
  assert.equal(invoiceCommissionBase({ amount_paid: 8560, tax: 560 }), 8000)
  assert.equal(invoiceCommissionBase({ amount_paid: 8560, total_taxes: [{ amount: 500 }, { amount: 60 }] }), 8000)
  assert.equal(invoiceCommissionBase({ amount_paid: 0, tax: 0 }), 0)
  const w = world()
  assert.equal((await w.pay('in_1', { amountCents: 8000 })).commissionCents, 2400)
})

test('a credit pack pays its own rate and does not make anyone a paying referral', async () => {
  const w = world()
  assert.deepEqual(await w.pay('cs_1', { kind: 'credit_pack', amountCents: 199, rate: 0.10 }), { becamePaying: false, commissionCents: 19 })
  assert.deepEqual(await w.pay('cs_2', { kind: 'credit_pack', amountCents: 999, rate: 0.15 }), { becamePaying: false, commissionCents: 149 })
  assert.deepEqual(w.ledger().map(r => [r.event_type, r.commission_rate]), [['credit_pack', 0.10], ['credit_pack', 0.15]])
  assert.deepEqual([w.referral().status, w.partner().active_referral_count], ['pending', 0])
  assert.equal((await w.pay('in_1')).becamePaying, true, 'their first subscription still counts as the first')
})

test('the 100th paying referral moves the partner to 40%, and it stays after people leave', async () => {
  const w = world({ others: 99 })
  assert.equal((await w.pay('in_1')).commissionCents, 240, 'the payment that brings the 100th still earns 30%')
  assert.deepEqual([w.partner().active_referral_count, w.partner().commission_rate], [100, 0.4])
  assert.equal((await w.pay('in_2')).commissionCents, 320)
  for (const r of w.db.tables.referral_conversions.slice(0, 40)) r.status = 'pending'
  assert.equal((await w.pay('in_3')).commissionCents, 320, '61 left, still 40%')
  assert.deepEqual([w.partner().active_referral_count, w.partner().commission_rate], [60, 0.4])
  const below = world({ others: 98 })
  await below.pay('in_1')
  assert.deepEqual([below.partner().commission_rate, (await below.pay('in_2')).commissionCents], [0.3, 240], '99 is not 100')
})

test('nobody is paid for themselves, while suspended, or without a portal profile', async () => {
  const self = world({ referral: { affiliate_user_id: 'buyer' } })
  assert.equal((await self.pay('in_1')).commissionCents, 0)
  const suspended = world({ affiliate: { status: 'suspended' } })
  assert.deepEqual(await suspended.pay('in_1'), { becamePaying: true, commissionCents: 0 })
  const nobody = world({ referral: null })
  assert.deepEqual(await nobody.pay('in_1'), { becamePaying: false, commissionCents: 0 })
  const noProfile = world({ profile: false })
  assert.match((await noProfile.pay('in_1')).problem, /no portal profile/)
  for (const w of [self, suspended, nobody, noProfile]) assert.equal(w.ledger().length, 0)
})

// ── The same payment more than once ─────────────────────────────────────────

test('a payment Stripe sends again changes nothing', async () => {
  const w = world()
  await w.pay('in_1')
  const before = JSON.stringify(w.db.tables)
  for (let i = 0; i < 3; i++) assert.deepEqual(await w.pay('in_1'), { becamePaying: false, commissionCents: 0 })
  assert.equal(JSON.stringify(w.db.tables), before)
})

test('two deliveries of one payment, at any distance apart, make one row', async () => {
  let bothTried = 0
  for (let gap = 0; gap < 90; gap++) {
    const w = world()
    const first = w.pay('in_1')
    for (let i = 0; i < gap; i++) await null
    const results = await Promise.all([first, w.pay('in_1')])
    assert.equal(w.ledger().length, 1, `gap ${gap}`)
    assert.equal((await w.money()).earnedCents, 240, `gap ${gap}`)
    assert.equal(results.reduce((s, r) => s + r.commissionCents, 0), 240, `gap ${gap}: credited once`)
    assert.equal(results.filter(r => r.becamePaying).length, 1, `gap ${gap}: one new customer, so referral credits go out once`)
    assert.deepEqual([w.referral().total_earned, w.partner().active_referral_count], [2.4, 1], `gap ${gap}`)
    if (w.db.log.filter(c => c.op === 'insert' && c.table === 'affiliate_conversions').length === 2) bothTried++
  }
  assert.ok(bothTried > 0, 'some of them must reach the database together, or this proved nothing')
})

test('ten at once still make one row, and different payments are never mixed up', async () => {
  const w = world()
  await Promise.all([...Array(10).fill('in_1'), ...Array(10).fill('in_2')].map(id => w.pay(id)))
  assert.deepEqual(w.ledger().map(r => r.stripe_session_id).sort(), ['in_1', 'in_2'])
  assert.equal((await w.money()).earnedCents, 480)
  assert.notEqual(ledgerRowId('in_1'), ledgerRowId('in_2'))
  assert.equal(ledgerRowId('in_1'), ledgerRowId('in_1'))
  assert.notEqual(ledgerRowId('in_1'), rowIdFor('in_1'))
})

test('an old invoice sent again does not bring back a customer who left', async () => {
  const w = world()
  await w.pay('in_1')
  w.referral().status = 'pending' // what the webhook writes when a subscription ends
  await w.pay('in_1')
  assert.equal(w.referral().status, 'pending')
  assert.equal(w.partner().active_referral_count, 0)
  assert.equal((await w.pay('in_9')).becamePaying, true, 'coming back and paying does')
})

// ── When something fails ────────────────────────────────────────────────────

test('wherever it stops, sending the payment again ends in the same place', async () => {
  const state = w => ({
    ledger: w.ledger().map(r => [r.id, r.event_type, r.commission_cents, r.commission_rate, r.status]),
    referral: [w.referral().status, w.referral().total_earned],
    partner: [w.partner().active_referral_count, w.partner().commission_rate],
  })
  for (const setup of [{}, { others: 99 }]) {
    const clean = world(setup)
    await clean.pay('in_1')
    let calls = 0
    const counting = world(setup)
    await counting.pay('in_1', {}, { from: t => { calls++; return counting.db.from(t) } })
    assert.ok(calls > 8, `${calls} calls`)
    for (let stop = 1; stop <= calls; stop++) {
      const w = world(setup)
      let n = 0
      await w.pay('in_1', {}, { from: t => { if (++n >= stop) throw new Error('the server stopped here'); return w.db.from(t) } }).catch(() => {})
      assert.equal((await w.money()).earnedCents, w.ledger().reduce((s, r) => s + r.commission_cents, 0), `stop ${stop}: the balance is the ledger`)
      await w.pay('in_1')
      assert.deepEqual(state(w), state(clean), `stopped at call ${stop} of ${calls}`)
    }
  }
})

test('a failed write after the ledger row loses no money, and the next try catches the copies up', async () => {
  for (const broken of ['update affiliates', 'update referral_conversions']) {
    const w = world({ referral: { status: 'locked' } })
    w.fail[broken] = true
    assert.equal((await w.pay('in_1')).commissionCents, 240, broken)
    assert.equal((await w.money()).earnedCents, 240, broken)
    delete w.fail[broken]
    assert.equal((await w.pay('in_1')).commissionCents, 0, 'not paid twice')
    assert.deepEqual([w.ledger().length, w.partner().active_referral_count, w.referral().total_earned], [1, 1, 2.4], broken)
  }
})

test('when the ledger row cannot be saved, nothing is owed, it says so, and trying again records it', async () => {
  const w = world()
  w.fail['insert affiliate_conversions'] = true
  const result = await w.pay('in_1')
  assert.deepEqual([result.becamePaying, result.commissionCents], [true, 0])
  assert.match(result.problem, /ledger write/)
  assert.equal((await w.money()).earnedCents, 0)
  delete w.fail['insert affiliate_conversions']
  assert.equal((await w.pay('in_1')).commissionCents, 240)
})

test('a read that fails records nothing rather than guessing', async () => {
  for (const table of ['affiliate_conversions', 'referral_conversions', 'affiliates', 'affiliate_profiles']) {
    const w = world()
    w.fail[`select ${table}`] = true
    assert.ok((await w.pay('in_1')).problem, table)
    assert.equal(w.ledger().length, 0, table)
    await assert.rejects(async () => { w.fail['select affiliate_conversions'] = true; await w.money() }, /affiliate_conversions/, 'a balance that cannot be read is not $0')
  }
})

// ── The hold ────────────────────────────────────────────────────────────────

test('a commission is held 60 days, then can be cashed out', async () => {
  const w = world()
  for (const id of ['in_1', 'in_2', 'in_3']) await w.pay(id)
  const [a, b, c] = w.ledger()
  a.converted_at = ago(PAYOUT_HOLD_DAYS + 0.01)
  b.converted_at = ago(PAYOUT_HOLD_DAYS - 0.01)
  c.converted_at = 'not a date'
  const m = await w.money()
  assert.deepEqual([PAYOUT_HOLD_DAYS, m.earnedCents, m.heldCents, m.availableCents], [60, 720, 480, 240])
  a.status = 'reversed'
  assert.deepEqual([(await w.money()).earnedCents, (await w.money()).availableCents], [480, 0], 'a reversed one is not owed')
})

test('a payment recorded late is held from the day it was paid', async () => {
  const w = world()
  await w.pay('in_1', { paidAt: new Date(ago(5)) })
  assert.ok(Math.abs(Date.parse(w.ledger()[0].converted_at) - Date.parse(ago(5))) < 5000)
})

test('the lists show the ledger, for each partner their own', async () => {
  const w = world({ others: 2 })
  await w.pay('in_1')
  w.ledger()[0].converted_at = ago(61)
  w.db.tables.affiliate_profiles.push({ id: 'prof-2', user_id: 'someone', status: 'active' })
  const figures = await partnerFigures(w.db, w.db.tables.affiliate_profiles)
  assert.deepEqual(figures({ id: 'prof-1', user_id: 'partner' }), {
    active_referral_count: 3, commission_rate: 0.3, total_earnings_cents: 240, lifetime_earnings_cents: 240,
    yearly_earnings_cents: new Date(ago(61)).getUTCFullYear() === new Date().getUTCFullYear() ? 240 : 0,
    held_cents: 0, available_balance_cents: 240, on_the_way_cents: 0, paid_out_cents: 0,
  })
  const none = figures({ id: 'prof-2', user_id: 'someone' })
  assert.deepEqual([none.active_referral_count, none.total_earnings_cents, none.available_balance_cents, none.commission_rate], [0, 0, 0, 0.3])
  assert.equal(figures({ id: null, user_id: null }).total_earnings_cents, 0)
})

test('referral screens count a paying customer from day one, and dollars are not credits', () => {
  const rows = [{ status: 'locked', total_earned: 240 }, { status: 'eligible' }, { status: 'paid' }, { status: 'pending' }, { status: null }]
  assert.deepEqual(countReferrals(rows), { total: 5, paying: 3, credits: 0 })
  assert.equal(countReferrals(Array(11).fill({ status: 'locked' })).credits, 200)
})

// ── Whose customer ──────────────────────────────────────────────────────────

test("a partner's code takes over a referral that never earned, and never one that did", async () => {
  const w = world()
  w.db.tables.affiliates.push({ id: 'aff-2', user_id: 'partner-2', status: 'active' })
  const useCode = () => recordCodeReferral(w.db, { buyerUserId: 'buyer', affiliateId: 'aff-2', code: 'TWO' })
  await w.pay('in_1')
  w.referral().total_earned = 0 // the copy is behind: the ledger still knows
  await useCode()
  assert.equal(w.referral().affiliate_user_id, 'partner')
  w.db.tables.affiliate_conversions.length = 0
  w.fail['select affiliate_conversions'] = true
  await useCode()
  assert.equal(w.referral().affiliate_user_id, 'partner', "can't tell, so nobody is moved")
  delete w.fail['select affiliate_conversions']
  await useCode()
  assert.equal(w.referral().affiliate_user_id, 'partner-2')
  assert.ok(Date.now() - Date.parse(w.referral().converted_at) < 5000, 'theirs from today, so an older payment is not')
})

// ── The daily check ─────────────────────────────────────────────────────────

const PRO = 'price_1U3jSI7OMwDowUuUm0oMEpiT'
const at = iso => Math.floor(Date.parse(iso) / 1000)
const invoice = (id, more = {}) => ({ id, amount_paid: 800, created: at(ago(2)), status_transitions: { paid_at: at(ago(2)) }, charge: { amount_refunded: 0, disputed: false }, subscription: { metadata: { user_id: 'buyer' }, items: { data: [{ price: { id: PRO } }] } }, ...more })
const pack = (id, more = {}) => ({ id, payment_status: 'paid', created: at(ago(2)), amount_total: 999, total_details: { amount_tax: 0 }, payment_intent: { latest_charge: { amount_refunded: 0, disputed: false } }, metadata: { type: 'credit_pack', user_id: 'buyer', price_id: 'price_1TFMIA7OMwDowUuUwI3SEGCR' }, ...more })
const stripeWith = (invoices = [], sessions = []) => {
  const asked = []
  const list = (name, rows) => args => { asked.push([name, args]); return (async function* () { yield* rows })() }
  return { asked, get: () => ({ invoices: { list: list('invoices', invoices) }, checkout: { sessions: { list: list('sessions', sessions) } } }) }
}

test('the daily check records what the webhook missed, once, and says so', async () => {
  const w = world()
  await w.pay('in_1')
  const stripe = stripeWith([invoice('in_1'), invoice('in_2')], [pack('cs_1')])
  const check = await recordMissedCommissions(w.db, stripe.get)
  assert.deepEqual(check, { referrals: 1, payments: 3, recordedLate: [{ sourceId: 'in_2', cents: 240 }, { sourceId: 'cs_1', cents: 149 }], problems: [] })
  assert.equal((await w.money()).earnedCents, 240 + 240 + 149)
  assert.ok(Math.abs(Date.parse(w.ledger()[1].converted_at) - Date.parse(ago(2))) < 5000, 'held from the day it was paid')
  const mail = commissionCheckEmail(check, 'https://x.test')
  assert.match(mail.subject, /missed, and is recorded now/)
  assert.match(mail.html, /in_2: \$2\.40.*cs_1: \$1\.49/)
  const again = await recordMissedCommissions(w.db, stripe.get)
  assert.deepEqual([again.recordedLate, commissionCheckEmail(again, '')], [[], null], 'a normal day sends nothing')
})

test('a White Label subscription, which does not name the account, is found by its customer', async () => {
  for (const mine of [{ stripe_subscription_id: 'sub_9', stripe_customer_id: null }, { stripe_subscription_id: 'sub_pro', stripe_customer_id: 'cus_9' }]) {
    const w = world()
    w.db.tables.user_settings = [{ user_id: 'buyer', ...mine }, { user_id: 'stranger', stripe_subscription_id: null, stripe_customer_id: null }]
    const inv = invoice('in_wl', { customer: 'cus_9', amount_paid: 2000, subscription: { id: 'sub_9', metadata: {}, items: { data: [{ price: { id: 'price_1TFMHt7OMwDowUuU56Fzw4fE' } }] } } })
    assert.deepEqual((await recordMissedCommissions(w.db, stripeWith([inv]).get)).recordedLate, [{ sourceId: 'in_wl', cents: 600 }])
  }
})

test('the check never makes money owed that was not', async () => {
  const cases = {
    'paid before they were this partner’s referral': [{}, invoice('in_x', { status_transitions: { paid_at: at(ago(11)) } })],
    'paid before the partner was approved': [{ affiliate: { joined_at: ago(1), reviewed_at: ago(1) } }, invoice('in_x')],
    'paid during a suspension that has ended': [{ affiliate: { reviewed_at: ago(1) } }, invoice('in_x')],
    'no date for when the partner joined': [{ affiliate: { joined_at: null, reviewed_at: null }, referral: { converted_at: 'unknown' } }, invoice('in_x')],
    'the partner is suspended': [{ affiliate: { status: 'suspended' } }, invoice('in_x')],
    'refunded': [{}, invoice('in_x', { charge: { amount_refunded: 800, disputed: false } })],
    'disputed': [{}, invoice('in_x', { charge: { amount_refunded: 0, disputed: true } })],
    'nothing was paid': [{}, invoice('in_x', { amount_paid: 0 })],
    'not something a partner earns on': [{}, invoice('in_x', { subscription: { metadata: { user_id: 'buyer' }, items: { data: [{ price: { id: 'price_other' } }] } } })],
    'someone nobody referred': [{}, invoice('in_x', { subscription: { metadata: { user_id: 'stranger' }, items: { data: [{ price: { id: PRO } }] } } })],
    'no account on the payment': [{}, invoice('in_x', { subscription: { metadata: {}, items: { data: [{ price: { id: PRO } }] } } })],
  }
  for (const [why, [setup, inv]] of Object.entries(cases)) {
    const w = world(setup)
    assert.deepEqual((await recordMissedCommissions(w.db, stripeWith([inv]).get)).recordedLate, [], why)
    assert.equal(w.ledger().length, 0, why)
  }
  for (const [why, more] of Object.entries({ unpaid: { payment_status: 'unpaid' }, refunded: { payment_intent: { latest_charge: { amount_refunded: 999 } } }, 'not a credit pack': { metadata: { type: 'x_booster', user_id: 'buyer' } } })) {
    const w = world()
    assert.deepEqual((await recordMissedCommissions(w.db, stripeWith([], [pack('cs_x', more)]).get)).recordedLate, [], why)
  }
})

test('with no referrals the check never calls Stripe, and one that cannot look is not a clean day', async () => {
  const w = world({ referral: null })
  const stripe = stripeWith([invoice('in_1')])
  assert.deepEqual(await recordMissedCommissions(w.db, () => { throw new Error('asked Stripe') }), { referrals: 0, payments: 0, recordedLate: [], problems: [] })
  assert.equal(stripe.asked.length, 0)
  const blind = world()
  blind.fail['select referral_conversions'] = true
  await assert.rejects(recordMissedCommissions(blind.db, stripe.get), /referral_conversions/)
  await assert.rejects(recordMissedCommissions(world().db, () => ({ invoices: { list: () => { throw new Error('Stripe is down') } } })), /Stripe is down/)
})

test('a payment the check cannot record is reported, and tried again the next day', async () => {
  const w = world()
  const stripe = stripeWith([invoice('in_1')])
  w.fail['insert affiliate_conversions'] = true
  const check = await recordMissedCommissions(w.db, stripe.get)
  assert.deepEqual([check.recordedLate, check.problems.map(p => p.sourceId)], [[], ['in_1']])
  assert.match(commissionCheckEmail(check, '').subject, /could not be recorded/)
  delete w.fail['insert affiliate_conversions']
  assert.equal((await recordMissedCommissions(w.db, stripe.get)).recordedLate.length, 1)
})

// ── Through the webhook itself ──────────────────────────────────────────────

const hook = readFileSync(join(repoRoot, 'app/api/stripe/webhook/route.ts'), 'utf8')

test('the check and the webhook earn on the same prices, at the same rates', () => {
  const prices = new Function(`${hook.slice(hook.indexOf('const STRIPE_PRO_PRICE_ID '), hook.indexOf('const CREDIT_PACK_PRICES'))}; return COMMISSIONABLE_PRICE_IDS`)()
  assert.ok(prices.size > 10)
  assert.deepEqual([...COMMISSION_PRICE_IDS].sort(), [...prices].sort())
  const rates = new Function(`return ${hook.match(/const CREDIT_PACK_RATES[^=]*= (\{[\s\S]*?\n\s*\})/)[1]}`)()
  assert.deepEqual(CREDIT_PACK_RATES, rates)
})

/** Hands the real webhook one Stripe event at a time. */
function webhook(w) {
  let event
  process.env.STRIPE_WEBHOOK_SECRET ??= 'whsec_test'
  const { POST } = loadWith('app/api/stripe/webhook/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    'next/cache': { revalidatePath() {} },
    '@supabase/supabase-js': { createClient: () => w.db },
    resend: { Resend: class { emails = { send: async () => ({}) } } },
    '@/lib/stripe': { stripe: { webhooks: { constructEvent: () => event }, subscriptions: { retrieve: async id => ({ id, metadata: { user_id: 'buyer' }, items: { data: [{ price: { id: PRO } }] } }) } } },
  }, quiet)
  return async (type, object) => {
    event = { id: `evt_${type}`, type, data: { object } }
    return POST({ text: async () => '{}', headers: { get: () => 'sig' } })
  }
}

test('first payment, renewal, credit pack and a repeat, through the webhook', async () => {
  const w = world()
  w.db.tables.user_settings = [{ user_id: 'buyer', ai_credits_remaining: 50, paid_credits: 0 }]
  const send = webhook(w)
  const bill = (id, reason) => send('invoice.payment_succeeded', { id, subscription: 'sub_1', amount_paid: 856, tax: 56, billing_reason: reason })
  assert.equal((await bill('in_1', 'subscription_create')).status, 200)
  await bill('in_1', 'subscription_create')
  await bill('in_2', 'subscription_cycle')
  const buyPack = { id: 'cs_1', payment_intent: 'pi_1', amount_total: 499, total_details: { amount_tax: 0 }, metadata: { type: 'credit_pack', user_id: 'buyer', price_id: 'price_1TFMI77OMwDowUuU0wDZWcCL' } }
  await send('checkout.session.completed', buyPack)
  await send('checkout.session.completed', buyPack)
  assert.deepEqual(w.ledger().map(r => [r.stripe_session_id, r.event_type, r.amount_cents, r.commission_cents]), [
    ['in_1', 'subscription', 800, 240], ['in_2', 'renewal', 800, 240], ['cs_1', 'credit_pack', 499, 49],
  ])
  assert.equal((await w.money()).earnedCents, 529)
  assert.equal(w.db.tables.user_settings[0].paid_credits, 300, 'the pack itself arrived once')
})

test('a commission that fails never fails the payment, and the check picks it up', async () => {
  const w = world()
  w.fail['insert affiliate_conversions'] = true
  const res = await webhook(w)('invoice.payment_succeeded', { id: 'in_1', subscription: 'sub_1', amount_paid: 800, billing_reason: 'subscription_create' })
  assert.equal(res.status, 200)
  assert.equal(w.ledger().length, 0)
  delete w.fail['insert affiliate_conversions']
  assert.deepEqual((await recordMissedCommissions(w.db, stripeWith([invoice('in_1')]).get)).recordedLate, [{ sourceId: 'in_1', cents: 240 }])
})
