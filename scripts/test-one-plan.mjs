#!/usr/bin/env node
/**
 * One person, one plan (lib/one-plan.ts). Runs the real checkout and billing routes against a
 * pretend Stripe that keeps customers, subscriptions and open payment pages, because the bug was
 * in what those three held together: two live plans, on two customers, for one person.
 *   node scripts/test-one-plan.mjs
 */
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const read = p => readFileSync(join(repoRoot, p), 'utf8').replace(/\r\n/g, '\n')
const { STRIPE_PLAN_PRICE_IDS: PLAN, STRIPE_ADDON_PRICE_IDS: ADDON, SUBSCRIPTIONS_ON_SALE } = loadTs(join(repoRoot, 'lib/site-facts.ts'))
const { soldAs, payingTwice } = loadTs(join(repoRoot, 'lib/one-plan.ts'))
const ME = { id: 'u', email: 'u@example.com' }

const sub = (id, price, more = {}) => ({ id, status: 'active', metadata: { user_id: 'u' }, cancel_at_period_end: false, items: { data: [{ id: `item_${id}`, price: { id: price }, current_period_end: 1_799_419_903 }] }, ...more })
const page = (id, price, more = {}) => ({ id, status: 'open', email: ME.email, metadata: { user_id: 'u' }, line_items: { data: [{ price: { id: price } }] }, ...more })

/** `customers` is [{ id, email, subs }]; switching is Stripe's "Customers can switch plans". */
function fakeStripe({ customers = [], pages = [], switching = false, down = false, gone = [] } = {}) {
  const did = { created: [], expired: [], opened: [] }
  const answer = x => { if (down) throw new Error('Stripe is down'); return x }
  const all = () => customers.flatMap(c => c.subs.map(s => ({ ...s, customer: c.id })))
  return {
    did,
    customers: { list: async ({ email }) => answer({ data: customers.filter(c => c.email === email).map(c => ({ id: c.id, subscriptions: { data: all().filter(s => s.customer === c.id && s.status !== 'canceled') } })) }) },
    subscriptions: {
      retrieve: async id => { const s = answer(all().find(x => x.id === id)); if (!s || gone.includes(id)) throw Object.assign(new Error('No such subscription'), { code: 'resource_missing' }); return s },
      list: async () => answer({ has_more: false, data: all().map(s => ({ ...s, customer: customers.find(c => c.id === s.customer) })) }),
    },
    checkout: { sessions: {
      list: async ({ customer_details, status }) => answer({ data: pages.filter(p => p.email === customer_details.email && p.status === status) }),
      expire: async id => { const p = pages.find(x => x.id === id); if (p.status !== 'open' || p.stuck) throw new Error('cannot be expired'); p.status = 'expired'; did.expired.push(id) },
      retrieve: async id => pages.find(p => p.id === id),
      create: async p => { did.created.push(p); return { url: 'https://pay.test' } },
    } },
    billingPortal: { sessions: { create: async p => {
      if (p.flow_data && !switching) throw new Error('the subscription update feature in the portal configuration is disabled')
      if (gone.includes(p.customer)) throw new Error('No such customer')
      did.opened.push(p)
      return { url: p.flow_data ? 'https://switch.test' : 'https://billing.test' }
    } } },
  }
}

function load(route, stripe, settings, workspaces = []) {
  const db = fakeDb({ user_settings: [{ user_id: 'u', plan: 'free', ...settings }], workspaces, coupons: [{ id: 'c', code: 'HALF', active: true, discount_type: 'percent', discount_value: 50, stripe_promo_id: 'promo_half' }], coupon_redemptions: [] })
  return loadWith(route, {
    'next/server': { NextResponse: { json: (b, init) => new Response(JSON.stringify(b), init) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], get: () => undefined }) },
    '@supabase/ssr': { createServerClient: () => ({}) },
    '@supabase/supabase-js': { createClient: () => db },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user: ME } }) },
    '@/lib/stripe': { stripe },
    '@/lib/partner-commission': { recordCodeReferral: async () => {} },
  }, { console: { ...console, warn: () => {}, error: () => {} } })
}
async function buy(body, world = {}, settings = {}, workspaces = []) {
  const stripe = fakeStripe(world)
  const res = await load('app/api/stripe/checkout/route.ts', stripe, settings, workspaces).POST({ json: async () => (typeof body === 'string' ? { priceId: body } : body) })
  return { status: res.status, body: await res.json(), ...stripe.did }
}
async function billing(world = {}, settings = {}) {
  const stripe = fakeStripe(world)
  const res = await load('app/api/stripe/portal/route.ts', stripe, settings).POST({})
  return { status: res.status, body: await res.json(), ...stripe.did }
}
const holding = (...subs) => ({ customers: [{ id: 'cus_1', email: ME.email, subs }] })

test('every plan price Stripe can bill is known here, by the same name the webhook gives it', () => {
  const webhook = read('app/api/stripe/webhook/route.ts')
  const ids = Object.fromEntries(Array.from(webhook.matchAll(/const (STRIPE_\w+)\s*=\s*'(price_\w+)'/g), m => [m[1], m[2]]))
  const plans = Array.from(webhook.match(/const PRICE_TO_PLAN[^{]*\{([\s\S]*?)\n\}/)[1].matchAll(/\[(\w+)\]:\s*'(pro|agency)'/g), m => [ids[m[1]], m[2]])
  assert.equal(plans.length, 8)
  for (const [id, plan] of plans) assert.deepEqual([soldAs(id)?.kind, soldAs(id)?.name.toLowerCase()], ['plan', plan], id)
  for (const id of SUBSCRIPTIONS_ON_SALE) assert.ok(soldAs(id), `${id} is on sale`)
  assert.deepEqual([soldAs(PLAN.proAnnual).every, soldAs(PLAN.agencyAnnual).every, soldAs(PLAN.proMonthly).every], ['year', 'year', 'month'])
  assert.equal(soldAs('price_1TFMI47OMwDowUuUhTrbe3oq'), null, 'a credit pack can be bought again and again')
})

test('a second plan is not sold, even when the first is on a customer we never stored', async () => {
  for (const [world, settings] of [
    [holding(sub('a', PLAN.proMonthly)), { stripe_subscription_id: 'a', stripe_customer_id: 'cus_1' }],
    [holding(sub('a', PLAN.proMonthly)), {}],
    [{ customers: [{ id: 'cus_1', email: 'an-old-address@example.com', subs: [sub('a', PLAN.proMonthly)] }] }, { stripe_subscription_id: 'a' }],
    [holding(sub('a', PLAN.proMonthly, { status: 'trialing', metadata: {} })), {}],
  ]) {
    const r = await buy(PLAN.proMonthly, world, settings)
    assert.deepEqual([r.status, r.created.length, r.body.billing], [409, 0, true])
    assert.match(r.body.error, /already have Pro\. Nothing was charged/)
  }
})

test('a retired Pro price still counts as Pro', async () => {
  const r = await buy(PLAN.proMonthly, holding(sub('a', 'price_1T9S2v7OMwDowUuULHznqUD5')))
  assert.deepEqual([r.status, r.created.length], [409, 0])
})

test('Pro to Agency goes to Stripe\'s switch page when switching is on', async () => {
  const r = await buy(PLAN.agencyMonthly, { ...holding(sub('a', PLAN.proMonthly)), switching: true })
  assert.deepEqual([r.status, r.body.url, r.created.length], [200, 'https://switch.test', 0])
  const { type, subscription_update_confirm: to } = r.opened[0].flow_data
  assert.deepEqual([type, r.opened[0].customer, to.subscription, to.items], ['subscription_update_confirm', 'cus_1', 'a', [{ id: 'item_a', price: PLAN.agencyMonthly, quantity: 1 }]])
  const coded = await buy({ priceId: PLAN.agencyMonthly, coupon_code: 'HALF' }, { ...holding(sub('a', PLAN.proMonthly)), switching: true })
  assert.deepEqual(coded.opened[0].flow_data.subscription_update_confirm.discounts, [{ promotion_code: 'promo_half' }], 'a code the page said was applied is applied')
})

test('and says how to switch when it is off, without selling a second one', async () => {
  const r = await buy(PLAN.agencyMonthly, holding(sub('a', PLAN.proMonthly)))
  assert.deepEqual([r.status, r.created.length], [409, 0])
  assert.match(r.body.error, /already pay for Pro\. To move to Agency without paying twice, email \S+@\S+ and we'll switch it/)
  assert.match(r.body.ask, /from Pro to Agency/)
  const yearly = await buy(PLAN.proAnnual, holding(sub('a', PLAN.proMonthly)))
  assert.match(yearly.body.error, /already pay for Pro\. To pay for it by the year without paying twice/)
})

test('a failed payment is answered with the card, and an ending plan with its date', async () => {
  const late = await buy(PLAN.agencyMonthly, { ...holding(sub('a', PLAN.proMonthly, { status: 'past_due' })), switching: true })
  assert.deepEqual([late.status, late.body.billing, late.opened.length], [409, true, 0])
  assert.match(late.body.error, /last payment didn't go through/)
  const ending = await buy(PLAN.proMonthly, holding(sub('a', PLAN.proMonthly, { cancel_at_period_end: true })))
  assert.match(ending.body.error, /You have Pro until January 8, 2027\. To keep it after that, turn renewal back on/)
})

test('nobody is turned away who has nothing live', async () => {
  for (const [world, settings] of [
    [{}, {}],
    [{}, { plan: 'pro' }], // given Pro by hand, never billed
    [holding(sub('a', PLAN.proMonthly, { status: 'canceled' })), { stripe_subscription_id: 'a' }],
    [holding(sub('a', PLAN.proMonthly, { status: 'incomplete_expired' })), {}],
    [{ gone: ['a'] }, { stripe_subscription_id: 'a' }], // Stripe no longer has it
    [holding(sub('a', ADDON.hermesPro)), { hermes_subscription_id: 'a' }], // an add-on is not a plan
    [holding(sub('a', 'price_of_renewalmate')), {}],
    [{ customers: [{ id: 'cus_9', email: 'someone@else.com', subs: [sub('a', PLAN.proMonthly, { metadata: { user_id: 'x' } })] }] }, {}],
  ]) {
    const r = await buy(PLAN.proMonthly, world, settings)
    assert.deepEqual([r.status, r.body.url, r.created.length], [200, 'https://pay.test', 1], JSON.stringify(settings))
  }
})

test('a pass and a plan: a plan holder gets no pass, a pass holder can start a plan', async () => {
  const pass = sub('a', PLAN.proMonthly, { metadata: { user_id: 'u', pass: 'month' }, cancel_at_period_end: true })
  assert.equal((await buy(PLAN.proMonthly, holding(pass), { plan: 'pro' })).status, 200)
  assert.equal((await buy(PLAN.agencyMonthly, holding(pass), { plan: 'pro' })).status, 200)
  const r = await buy({ pass: true }, holding(sub('a', PLAN.agencyMonthly)))
  assert.deepEqual([r.status, r.created.length], [400, 0], 'even while our own table still says free')
  const both = await buy(PLAN.proMonthly, holding(pass, sub('b', PLAN.proMonthly)))
  assert.deepEqual([both.status, both.created.length], [409, 0], 'the plan beside the pass is the one that counts')
})

test('add-ons: one HERMES, and one SOMA for each workspace', async () => {
  assert.equal((await buy(ADDON.hermesPro, holding(sub('a', PLAN.proMonthly)))).status, 200)
  assert.equal((await buy(ADDON.hermesPro, holding(sub('a', ADDON.hermesStarter)))).status, 409)
  const soma = holding(sub('a', ADDON.somaAutopilot, { metadata: { user_id: 'u', workspace_id: 'w1' } }))
  const spaces = [{ id: 'w1', owner_id: 'u', soma_addon_subscription_id: 'a' }, { id: 'w2', owner_id: 'u' }]
  const same = await buy({ priceId: ADDON.somaFullSend, workspaceId: 'w1' }, soma, {}, spaces)
  assert.deepEqual([same.status, same.created.length], [409, 0])
  assert.match(same.body.error, /already pay for SOMA Autopilot\. To move to SOMA Full Send/)
  assert.equal((await buy({ priceId: ADDON.somaFullSend, workspaceId: 'w2' }, soma, {}, spaces)).status, 200)
})

test('payment pages left open for the same thing are closed first, and no others', async () => {
  const pages = () => [
    page('mine', PLAN.agencyMonthly), page('hermes', ADDON.hermesPro), page('pack', 'price_1TFMI47OMwDowUuUhTrbe3oq'),
    page('shared-address', PLAN.proMonthly, { metadata: { user_id: 'x' } }), page('done', PLAN.proMonthly, { status: 'complete' }),
  ]
  const sold = await buy(PLAN.proMonthly, { pages: pages() })
  assert.deepEqual([sold.status, sold.expired], [200, ['mine']])
  const refused = await buy(PLAN.proMonthly, { ...holding(sub('a', PLAN.proMonthly)), pages: pages() })
  assert.deepEqual([refused.status, refused.expired], [409, ['mine']], 'closed for someone who already has a plan too')
  const stuck = await buy(PLAN.proMonthly, { pages: [page('mine', PLAN.proMonthly, { stuck: true })] })
  assert.deepEqual([stuck.status, stuck.created.length], [503, 0], 'one that stays payable means no second page')
})

test('when Stripe can\'t say, nothing is sold', async () => {
  const r = await buy(PLAN.proMonthly, { down: true })
  assert.deepEqual([r.status, r.created.length], [503, 0])
  assert.match(r.body.error, /nothing was charged/)
})

test('everything someone buys lands on the customer their billing page opens', async () => {
  const [first] = (await buy(PLAN.proMonthly)).created
  assert.deepEqual([first.customer_email, first.customer], [ME.email, undefined])
  const [next] = (await buy(ADDON.hermesPro, holding(sub('a', PLAN.proMonthly)))).created
  assert.deepEqual([next.customer, next.customer_email, next.customer_update], ['cus_1', undefined, { address: 'auto', name: 'auto' }])
  const [other] = (await buy(PLAN.proMonthly, { customers: [{ id: 'cus_rm', email: ME.email, subs: [sub('a', 'price_of_renewalmate')] }] })).created
  assert.equal(other.customer, undefined, 'never on a RenewalMate customer')
  const [deleted] = (await buy(PLAN.proMonthly, {}, { stripe_customer_id: 'cus_deleted' })).created
  assert.deepEqual([deleted.customer, deleted.customer_email], [undefined, ME.email], 'a customer Stripe no longer lists is not used')
})

test('billing opens for whoever pays, and says so when nobody does', async () => {
  assert.equal((await billing({}, { stripe_customer_id: 'cus_1' })).body.url, 'https://billing.test')
  const addon = await billing(holding(sub('a', ADDON.hermesPro)))
  assert.deepEqual([addon.status, addon.opened[0].customer], [200, 'cus_1'], 'an add-on bought without a plan can be cancelled')
  const free = await billing()
  assert.deepEqual([free.status, free.opened.length], [404, 0])
  assert.match(free.body.error, /Nothing is being charged/)
  assert.equal((await billing({ gone: ['cus_1'] }, { stripe_customer_id: 'cus_1' })).status, 502)
})

test('the morning check finds the person paying twice, and nobody else', async () => {
  const stripe = fakeStripe({ customers: [
    { id: 'c1', email: 'Two@example.com', subs: [sub('a', PLAN.proMonthly)] }, { id: 'c2', email: 'two@example.com', subs: [sub('b', PLAN.agencyMonthly, { metadata: {} })] },
    { id: 'c3', email: 'beside@example.com', subs: [sub('c', PLAN.proMonthly), sub('d', ADDON.hermesPro)] },
    { id: 'c4', email: 'ending@example.com', subs: [sub('e', PLAN.proMonthly), sub('f', PLAN.proMonthly, { cancel_at_period_end: true })] },
    { id: 'c5', email: 'client@example.com', subs: [sub('g', ADDON.somaFullSend, { metadata: { workspace_id: 'w1' } }), sub('h', ADDON.somaFullSend, { metadata: { workspace_id: 'w2' } })] },
    { id: 'c6', email: 'one@example.com', subs: [sub('i', PLAN.proMonthly), sub('j', PLAN.proMonthly, { status: 'canceled' })] },
  ] })
  assert.deepEqual(await payingTwice(stripe), [['a', 'b']])
})

test('the morning watch emails about it by id, and a Stripe that is down is a failed run', async () => {
  const watch = async world => {
    const mails = []
    const route = loadWith('app/api/cron/job-watch/route.ts', {
      'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
      '@/lib/supabase-admin': { getSupabaseAdmin: () => ({}) },
      '@/lib/job-heartbeat': { lateJobs: async () => [], lateJobsEmail: () => null },
      '@/lib/allowances': { checkAllowances: async () => ({ unread: [], reached: [], mail: null }) },
      '@/lib/paid-costs': { checkPaidCosts: async () => ({ due: [], mail: null }) },
      '@/lib/mail': { sendMailOrThrow: async m => { mails.push(m) } },
      // On its own in test-money-check.mjs.
      '@/lib/money-check': { checkMoney: async () => ({}), moneyCheckEmail: () => null },
      '@/lib/stripe': { getStripe: () => null, stripe: fakeStripe(world) },
    }, { console: { ...console, error: () => {} } })
    process.env.CRON_SECRET = 'secret'
    const { status, body } = await route.GET({ headers: { get: () => 'Bearer secret' } })
    return { status, twice: body.twice, mails }
  }
  const found = await watch({ customers: [{ id: 'c1', email: ME.email, subs: [sub('sub_a', PLAN.proMonthly)] }, { id: 'c2', email: ME.email, subs: [sub('sub_b', PLAN.proMonthly)] }] })
  assert.deepEqual([found.status, found.twice, found.mails.length], [200, 1, 1])
  assert.equal(found.mails[0].subject, 'One person is paying for two plans')
  assert.match(found.mails[0].html, /subscriptions\/sub_a">.*subscriptions\/sub_b">/)
  assert.doesNotMatch(found.mails[0].html, /example\.com/, 'the address stays in Stripe')
  const fine = await watch(holding(sub('a', PLAN.proMonthly)))
  assert.deepEqual([fine.status, fine.twice, fine.mails.length], [200, 0, 0])
  const down = await watch({ down: true })
  assert.deepEqual([down.status, down.twice, down.mails.length], [500, null, 0])
})

test('every screen that sells a subscription shows why it did not open', () => {
  const screens = execSync("git grep -l \"fetch('/api/stripe/checkout'\" -- app components", { cwd: repoRoot, encoding: 'utf8' }).trim().split('\n')
  assert.ok(screens.length >= 6)
  for (const file of screens) assert.match(read(file), /<PlanNotice |showToast\(data\.error|setErr\(data\.error/, file)
})
