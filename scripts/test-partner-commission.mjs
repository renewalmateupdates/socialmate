#!/usr/bin/env node
/**
 * Partner commissions, from a customer's payment to what the partner can cash out
 * (Dec 24, 2026).
 *
 * The ledger insert left out two columns the table requires and named the partner
 * by the wrong id, so the database refused every row and nobody could have earned.
 * Nothing had tested it, and the balance updates behind it had never run.
 *
 *   node scripts/test-partner-commission.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const quiet = { console: { ...console, log() {}, warn() {}, error() {} } }
const { creditPartnerCommission } = loadWith('lib/partner-commission.ts', {}, quiet)
const { getAffiliateAvailableBalanceCents, deductAffiliateEarnings, PAYOUT_HOLD_DAYS } = loadWith('lib/affiliate-balance.ts', {}, quiet)

// What the live table refuses (docs/sql/AFFILIATE_SQL.md, checked against production Dec 24, 2026).
const EVENT_TYPES = ['signup', 'subscription', 'credit_pack', 'upgrade', 'renewal']
const STATUSES = ['pending', 'holding', 'available', 'paid', 'reversed', 'forfeited']
function refuses(row, profiles) {
  if (!profiles.some(p => p.id === row.affiliate_id)) return 'affiliate_id is not a partner profile'
  if (!EVENT_TYPES.includes(row.event_type)) return `event_type ${row.event_type}`
  if (!(row.commission_rate >= 0 && row.commission_rate < 10)) return `commission_rate ${row.commission_rate}`
  if (!Number.isInteger(row.amount_cents) || !Number.isInteger(row.commission_cents)) return 'cents must be whole'
  if (!STATUSES.includes(row.status)) return `status ${row.status}`
  return null
}

function world({ affiliate = {}, referral = {}, profile = true } = {}) {
  const db = fakeDb({
    affiliates: [{ id: 'aff-1', user_id: 'partner', status: 'active', unpaid_earnings: 0, total_earnings: 0, active_referral_count: 0, commission_rate: 0.3, ...affiliate }],
    affiliate_profiles: profile ? [{ id: 'prof-1', user_id: 'partner', status: 'active' }] : [],
    referral_conversions: referral ? [{ id: 'ref-1', affiliate_user_id: 'partner', referred_user_id: 'buyer', status: 'pending', total_earned: 0, lock_expires_at: '2099-01-01T00:00:00Z', ...referral }] : [],
    affiliate_conversions: [],
  })
  const pay = (sourceId, more = {}) => creditPartnerCommission(db, { buyerUserId: 'buyer', amountCents: 800, sourceId, kind: 'subscription', ...more })
  const ledger = () => {
    const rows = db.tables.affiliate_conversions
    for (const row of rows) assert.equal(refuses(row, db.tables.affiliate_profiles), null)
    return rows
  }
  return { db, pay, ledger, partner: () => db.tables.affiliates[0], referral: () => db.tables.referral_conversions[0] }
}

test('a first payment is recorded and added to the balance', async () => {
  const w = world()
  assert.deepEqual(await w.pay('in_1'), { becamePaying: true, commissionCents: 240 })
  const [row, ...more] = w.ledger()
  assert.equal(more.length, 0)
  assert.equal(row.affiliate_id, 'prof-1')
  assert.deepEqual([row.event_type, row.commission_rate, row.commission_cents, row.status], ['subscription', 0.3, 240, 'holding'])
  assert.deepEqual([w.partner().unpaid_earnings, w.partner().total_earnings, w.partner().active_referral_count], [2.4, 2.4, 1])
  assert.deepEqual([w.referral().status, w.referral().total_earned], ['locked', 2.4])
})

test('the same payment sent twice by Stripe counts once, and the next month counts again', async () => {
  const w = world()
  await w.pay('in_1')
  assert.deepEqual(await w.pay('in_1'), { becamePaying: false, commissionCents: 0 })
  assert.equal(w.ledger().length, 1)
  assert.deepEqual(await w.pay('in_2'), { becamePaying: false, commissionCents: 240 })
  assert.deepEqual(w.ledger().map(r => r.event_type), ['subscription', 'renewal'])
  assert.deepEqual([w.partner().unpaid_earnings, w.partner().active_referral_count], [4.8, 1], 'one customer is one referral')
})

test('a credit pack pays its own rate and does not make anyone a paying referral', async () => {
  const w = world()
  assert.deepEqual(await w.pay('cs_1', { kind: 'credit_pack', amountCents: 999, rate: 0.15 }), { becamePaying: false, commissionCents: 149 })
  assert.deepEqual([w.ledger()[0].event_type, w.ledger()[0].commission_rate], ['credit_pack', 0.15])
  assert.equal(w.partner().active_referral_count, 0)
})

test('the 100th paying referral moves the partner to 40%, and it stays', async () => {
  const w = world({ affiliate: { active_referral_count: 99 } })
  await w.pay('in_1')
  assert.deepEqual([w.partner().active_referral_count, w.partner().commission_rate], [100, 0.4])
  assert.equal((await w.pay('in_2')).commissionCents, 320)
})

test('nobody is paid for themselves, while suspended, or without a record', async () => {
  const self = world({ referral: { affiliate_user_id: 'buyer' } })
  assert.equal((await self.pay('in_1')).commissionCents, 0)
  const suspended = world({ affiliate: { status: 'suspended' } })
  assert.deepEqual(await suspended.pay('in_1'), { becamePaying: true, commissionCents: 0 })
  const noProfile = world({ profile: false })
  assert.equal((await noProfile.pay('in_1')).commissionCents, 0)
  for (const w of [self, suspended, noProfile]) {
    assert.equal(w.ledger().length, 0)
    assert.equal(w.partner().unpaid_earnings, 0, 'never a balance with nothing behind it')
  }
})

test('a commission can be cashed out after the hold, not before', async () => {
  const w = world()
  await w.pay('in_1')
  await w.pay('in_2')
  assert.equal(await getAffiliateAvailableBalanceCents(w.db, 'partner'), 0, 'both are held')
  w.ledger()[0].converted_at = new Date(Date.now() - (PAYOUT_HOLD_DAYS + 1) * 86_400_000).toISOString()
  assert.equal(await getAffiliateAvailableBalanceCents(w.db, 'partner'), 240, 'the older one is free')
  await deductAffiliateEarnings(w.db, 'partner', 240)
  assert.equal(await getAffiliateAvailableBalanceCents(w.db, 'partner'), 0, 'paid out, and the newer one is still held')
  assert.equal(w.partner().unpaid_earnings, 2.4)
})
