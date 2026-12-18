#!/usr/bin/env node
/**
 * Tests for the one-month Pro pass (lib/pro-pass.ts, Dec 18, 2026).
 * A pass is a Pro Monthly subscription with renewal turned off after payment,
 * by the dashboard (/api/stripe/pass-confirm) and by a daily sweep.
 *   node scripts/test-pro-pass.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const { PRO_PASS, isPassSubscription, endPassRenewal, PASS_SEARCH_QUERY } = loadTs(join(root, 'lib/pro-pass.ts'))
const PLAN = read('lib/plan.ts')

function fakeStripe() {
  const calls = []
  return { calls, subscriptions: { update: async (id, p) => { calls.push([id, p]); return {} } } }
}

test('the pass price matches Pro monthly', () => {
  assert.equal(PRO_PASS.price, 8)
  assert.match(read('lib/site-facts.ts'), /proMonthly: 'price_1U3jSI7OMwDowUuUm0oMEpiT'/)
})

test('only a marked subscription is a pass', () => {
  assert.equal(isPassSubscription({ metadata: { pass: 'month' } }), true)
  assert.equal(isPassSubscription({ metadata: {} }), false)
  assert.equal(isPassSubscription(null), false)
})

test('renewal is turned off once, and never on a normal subscription', async () => {
  const s = fakeStripe()
  assert.equal(await endPassRenewal(s, { id: 'sub_1', metadata: { pass: 'month' }, cancel_at_period_end: false, status: 'active' }), 'ended')
  assert.deepEqual(s.calls, [['sub_1', { cancel_at_period_end: true }]])
  assert.equal(await endPassRenewal(s, { id: 'sub_1', metadata: { pass: 'month' }, cancel_at_period_end: true, status: 'active' }), 'already')
  assert.equal(await endPassRenewal(s, { id: 'sub_2', metadata: {}, cancel_at_period_end: false, status: 'active' }), 'not_pass')
  assert.equal(s.calls.length, 1)
})

test('the sweep searches for active passes', () => {
  assert.equal(PASS_SEARCH_QUERY, "metadata['pass']:'month' AND status:'active'")
})

test('checkout marks the pass, takes no codes and refuses a paid plan', () => {
  const r = read('app/api/stripe/checkout/route.ts')
  assert.match(r, /body\.pass === true/)
  assert.match(r, /\[PRO_PASS\.metaKey\]: PRO_PASS\.metaValue/)
  assert.match(r, /isPass \? undefined : body\.coupon_code/)
  assert.match(r, /You already have a paid plan/)
  assert.match(r, /pass_session=\{CHECKOUT_SESSION_ID\}/)
  // metadata reaches the subscription, which the sweep reads
  assert.match(r, /subscription_data: \{\s*metadata,/)
})

test('pass-confirm only acts on the caller\'s own checkout', () => {
  const r = read('app/api/stripe/pass-confirm/route.ts')
  assert.match(r, /getSignedInUser/)
  assert.match(r, /session\.metadata\?\.user_id !== user\.id/)
})

test('the daily sweep is registered', () => {
  assert.match(read('app/api/inngest/route.ts'), /endProPassRenewals,/)
  assert.ok(PLAN.length > 0)
})

test('the webhook was not changed for the pass', () => {
  assert.doesNotMatch(read('app/api/stripe/webhook/route.ts'), /pro-pass|PRO_PASS/)
})
