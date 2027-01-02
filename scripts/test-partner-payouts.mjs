#!/usr/bin/env node
/**
 * Partner payouts: what can be asked for, what can be approved, and what every
 * partner screen says about it (Dec 24, 2026). Runs the real routes against a
 * made-up database. The recording side is in test-partner-commission.mjs.
 *
 *   node scripts/test-partner-payouts.mjs
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const quiet = { console: { ...console, log() {}, warn() {}, error() {} } }
const { creditPartnerCommission } = loadWith('lib/partner-commission.ts', {}, quiet)
const { partnerMoney } = loadWith('lib/affiliate-balance.ts', {}, quiet)
const { cancelRefundedCommissions } = loadWith('lib/partner-refunds.ts', {}, quiet)
const rules = loadWith('lib/partner-payouts.ts')

const ago = days => new Date(Date.now() - days * 86_400_000).toISOString()
const PARTNER = { id: 'partner', email: 'partner@example.com' }
const ADMIN = { id: 'admin', email: 'socialmatehq@gmail.com' }

/** One partner with these commissions, each [cents, days ago], and the routes they and the admin call. */
function world(commissions = [], { status = 'active', open = true } = {}) {
  const fail = {}
  const profile = { id: 'prof-1', user_id: 'partner', email: PARTNER.email, full_name: 'Pat', status, stripe_account_id: 'acct_1', leaderboard_opt_in: true, display_name: 'Pat', created_at: ago(200) }
  const db = fakeDb({
    affiliates: [{ id: 'aff-1', user_id: 'partner', status: 'active', commission_rate: 0.3, active_referral_count: 7, applied_at: ago(200), joined_at: ago(200), reviewed_at: ago(200), unpaid_earnings: 999, total_earnings: 999 }],
    affiliate_profiles: [profile, { id: 'prof-2', user_id: 'someone', email: 's@example.com', status: 'active', created_at: ago(100) }],
    affiliate_conversions: commissions.map(([commission_cents, days], i) => ({ id: `c-${i}`, affiliate_id: 'prof-1', referred_user_id: `buyer-${i}`, amount_cents: commission_cents * 3, commission_cents, commission_rate: 0.3, status: 'holding', event_type: 'renewal', stripe_session_id: `in_${i}`, converted_at: ago(days), created_at: ago(days) })),
    affiliate_payouts: [],
    referral_conversions: commissions.map((_, i) => ({ id: `r-${i}`, affiliate_user_id: 'partner', referred_user_id: `buyer-${i}`, status: 'locked', converted_at: ago(150), created_at: ago(150) })),
  }, { fail, unique: { affiliate_conversions: ['id'], affiliate_payouts: ['id', 'stripe_transfer_id'] } })
  // The payout list and the approval read the partner through the payout.
  const from = db.from
  db.from = table => { if (table === 'affiliate_payouts') for (const p of db.tables.affiliate_payouts) p.affiliate_profiles = db.tables.affiliate_profiles.find(x => x.id === p.affiliate_id); return from(table) }

  const mail = [], transfers = {}
  // Stripe as it is asked about refunds: a payment nobody named was simply kept.
  const charges = {}, disputes = {}, looked = []
  const look = id => { looked.push(id); if (fail.refunds) throw new Error('Stripe is down'); return { id: `ch_${id}`, amount_refunded: 0, disputed: false, ...charges[id] } }
  const refundStripe = {
    invoices: { retrieve: async id => ({ id, charge: look(id) }) },
    checkout: { sessions: { retrieve: async id => ({ id, payment_intent: { latest_charge: look(id) } }) } },
    disputes: { list: async ({ charge }) => ({ data: disputes[charge] ?? [] }) },
  }
  let user = null
  const route = file => loadWith(file, {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) },
    '@supabase/ssr': { createServerClient: () => db },
    '@supabase/supabase-js': { createClient: () => db },
    resend: { Resend: class { emails = { send: async m => { mail.push(m); return {} } } } },
    '@/lib/stripe': { getStripe: () => refundStripe, stripe: { transfers: { retrieve: async id => {
      if (fail.stripe) throw new Error('Stripe is down')
      if (!transfers[id]) throw Object.assign(new Error('No such transfer'), { code: 'resource_missing' })
      return { id, currency: 'usd', destination: 'acct_1', reversed: false, amount_reversed: 0, ...transfers[id] }
    } } } },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/mail': { REPLY_TO: 'r@example.com', logIfRejected: async (_l, p) => p },
    // What a closing does is at the end of this file.
    '@/lib/partner-payouts': { ...rules, PAYOUTS_OPEN: open, PAYOUT_NOTE: open ? rules.PAYOUT_NOTE : 'Not open yet.' },
  }, quiet)
  const payout = route('app/api/partners/payout/route.ts')
  const call = (who, handler, path, body) => { user = who; return handler({ url: `http://site${path}`, nextUrl: new URL(`http://site${path}`), json: async () => body }) }
  return {
    db, fail, mail, profile, transfers, charges, disputes, looked, refundStripe,
    refunds: (only = { sinceDays: 130 }) => cancelRefundedCommissions(db, () => refundStripe, only),
    ask: () => call(PARTNER, payout.POST, '/'),
    answer: (action, id = db.tables.affiliate_payouts.at(-1).id, who = ADMIN, reference = undefined) => call(who, payout.PATCH, '/', { id, action, reference }),
    sent: (reference, id = db.tables.affiliate_payouts.at(-1).id, who = ADMIN) => call(who, payout.PATCH, '/', { id, action: 'sent', reference }),
    get: (who, file, path = '/') => call(who, route(file).GET, path),
    payouts: () => db.tables.affiliate_payouts.map(p => [p.status, p.amount_cents]),
    money: async () => (await partnerMoney(db, ['prof-1']))('prof-1'),
    mailTo: to => mail.filter(m => m.to === to).map(m => m.subject),
  }
}

// ── Asking ──────────────────────────────────────────────────────────────────

test('a request takes everything past the hold, once, and nothing that is held', async () => {
  const w = world([[3000, 61], [2000, 90], [5000, 59]])
  assert.equal((await w.ask()).status, 200)
  assert.deepEqual(w.payouts(), [['requested', 5000]])
  const m = await w.money()
  assert.deepEqual([m.earnedCents, m.heldCents, m.requestedCents, m.availableCents], [10000, 5000, 5000, 0])
  assert.deepEqual([w.mailTo(PARTNER.email).length, w.mailTo(ADMIN.email).length], [1, 1])
  assert.equal((await w.ask()).status, 409)
  assert.equal(w.payouts().length, 1)
})

test('under $25, or with everything still held, there is nothing to ask for', async () => {
  const small = world([[2499, 90]])
  const res = await small.ask()
  assert.deepEqual([res.status, res.body.error], [400, 'Minimum payout is $25.00. You have $24.99 available.'])
  assert.equal((await world([[9000, 10]]).ask()).status, 400)
  assert.equal((await world([]).ask()).status, 400)
  assert.equal((await world([[2500, 90]]).ask()).status, 200, 'exactly $25 is enough')
  for (const w of [small]) assert.deepEqual([w.payouts(), w.mail], [[], []])
})

test('two requests, at any distance apart, make one payout', async () => {
  let bothTried = 0
  for (let gap = 0; gap < 40; gap++) {
    const w = world([[4000, 90]])
    const first = w.ask()
    for (let i = 0; i < gap; i++) await null
    const both = await Promise.all([first, w.ask()])
    // The other one is told it is already waiting, or that nothing is left to ask for.
    assert.equal(both.filter(r => r.status === 200).length, 1, `gap ${gap}`)
    assert.ok(both.every(r => [200, 400, 409].includes(r.status)), `gap ${gap}`)
    assert.deepEqual(w.payouts(), [['requested', 4000]], `gap ${gap}`)
    assert.equal(w.mail.length, 2, `gap ${gap}: one confirmation, one note to the admin`)
    if (w.db.log.filter(c => c.op === 'insert').length === 2) bothTried++
  }
  assert.ok(bothTried > 0, 'some must reach the database together, or this proved nothing')
})

test('someone suspended or signed out asks for nothing', async () => {
  const w = world([[4000, 90]], { status: 'suspended' })
  assert.equal((await w.ask()).status, 403)
  assert.deepEqual(w.payouts(), [])
})

// ── Answering ───────────────────────────────────────────────────────────────

test('approving pays it once, however many times it is pressed', async () => {
  const w = world([[4000, 90]])
  await w.ask()
  const presses = await Promise.all([w.answer('approve'), w.answer('approve'), w.answer('approve')])
  assert.deepEqual(presses.map(r => r.status).sort(), [200, 409, 409])
  assert.equal((await w.answer('reject')).status, 409, 'and it cannot be turned down afterwards')
  assert.deepEqual(w.payouts(), [['approved', 4000]])
  assert.deepEqual(w.mailTo(PARTNER.email), ['Payout request received', 'Your payout has been approved!'])
  const m = await w.money()
  assert.deepEqual([m.approvedCents, m.paidOutCents, m.availableCents, m.earnedCents], [4000, 0, 0, 4000], 'approved is not paid')
})

// ── Recording that the money was sent ───────────────────────────────────────

test('it is paid once the transfer is recorded, and the partner can be paid again later', async () => {
  const w = world([[4000, 90]])
  w.transfers.tr_1 = { amount: 4000 }
  await w.ask()
  assert.equal((await w.sent('tr_1')).status, 409, 'not before it is approved')
  await w.answer('approve')
  const presses = await Promise.all([w.sent('tr_1'), w.sent('tr_1'), w.sent('tr_1')])
  assert.deepEqual(presses.map(r => r.status).sort(), [200, 409, 409])
  const [row] = w.db.tables.affiliate_payouts
  assert.deepEqual([row.status, row.stripe_transfer_id, Boolean(row.paid_at)], ['paid', 'tr_1', true])
  assert.deepEqual(w.mailTo(PARTNER.email), ['Payout request received', 'Your payout has been approved!', 'Your payout was sent'])
  assert.match(w.mail.at(-1).html, /tr_1/)
  assert.deepEqual([(await w.money()).paidOutCents, (await w.money()).approvedCents], [4000, 0])
  for (const action of ['approve', 'reject', 'not_sent']) assert.equal((await w.answer(action)).status, 409, `${action} after it was paid`)

  // Until Dec 24 a payout stayed open for good, so this second one was refused.
  w.db.tables.affiliate_conversions.push({ id: 'c-new', affiliate_id: 'prof-1', commission_cents: 3000, status: 'holding', converted_at: ago(70) })
  assert.equal((await w.ask()).status, 200)
  assert.deepEqual(w.payouts(), [['paid', 4000], ['requested', 3000]])
})

test('a Stripe transfer has to be the one that paid this payout', async () => {
  const wrong = { tr_less: { amount: 3999 }, tr_more: { amount: 4001 }, tr_eur: { amount: 4000, currency: 'eur' }, tr_other: { amount: 4000, destination: 'acct_2' }, tr_object: { amount: 4000, destination: { id: 'acct_2' } }, tr_back: { amount: 4000, reversed: true }, tr_part: { amount: 4000, amount_reversed: 1 } }
  const w = world([[4000, 90]])
  Object.assign(w.transfers, wrong, { tr_ok: { amount: 4000, destination: { id: 'acct_1' } } })
  await w.ask()
  await w.answer('approve')
  for (const id of [...Object.keys(wrong), 'tr_nothing']) {
    const r = await w.sent(id)
    assert.equal(r.status, 409, id)
    assert.match(r.body.error, /Nothing was recorded/, id)
  }
  for (const typed of ['', '  ', 'x', undefined, 'y'.repeat(201)]) assert.equal((await w.sent(typed)).status, 400, String(typed))
  w.fail.stripe = true
  assert.equal((await w.sent('tr_ok')).status, 503, 'not knowing is never a yes')
  w.fail.stripe = false
  assert.deepEqual([w.payouts(), w.mail.filter(m => /was sent/.test(m.subject)).length], [[['approved', 4000]], 0])
  w.db.tables.affiliate_payouts[0].stripe_account_id = 'acct_before'
  assert.equal((await w.sent('tr_other')).status, 409)
  w.profile.stripe_account_id = null
  w.db.tables.affiliate_payouts[0].stripe_account_id = null
  assert.equal((await w.sent('tr_ok')).status, 409, 'nor to a partner with no Stripe account on the payout')
  assert.equal((await w.sent('PayPal 5XK12345')).status, 200, 'sent another way is written down as said')
  assert.equal(w.db.tables.affiliate_payouts[0].notes, 'PayPal 5XK12345')
})

test('one transfer pays one payout, even for two pressed at the same moment', async () => {
  for (const [reference, together] of [['tr_1', false], ['tr_1', true], ['PayPal 5XK12345', false]]) {
    const w = world([])
    w.transfers.tr_1 = { amount: 4000 }
    for (const id of ['p-1', 'p-2']) w.db.tables.affiliate_payouts.push({ id, affiliate_id: id === 'p-1' ? 'prof-1' : 'prof-2', amount_cents: 4000, status: 'approved', stripe_account_id: 'acct_1' })
    const both = together ? await Promise.all([w.sent(reference, 'p-1'), w.sent(reference, 'p-2')]) : [await w.sent(reference, 'p-1'), await w.sent(reference, 'p-2')]
    assert.deepEqual(both.map(r => r.status).sort(), [200, 409], `${reference} ${together}`)
    assert.deepEqual(w.payouts().map(([s]) => s).sort(), ['approved', 'paid'])
  }
})

test('money that could not be sent goes back on the balance', async () => {
  const w = world([[4000, 90]])
  await w.ask()
  assert.equal((await w.answer('not_sent')).status, 409, 'only once it was approved')
  await w.answer('approve')
  assert.equal((await w.answer('not_sent')).status, 200)
  assert.equal((await w.money()).availableCents, 4000)
  assert.equal((await w.sent('PayPal 5XK12345')).status, 409, 'and it can no longer be marked as sent')
  assert.equal((await w.ask()).status, 200)
})

test('only the admin records a transfer, and an unknown answer is refused', async () => {
  const w = world([[4000, 90]])
  await w.ask()
  await w.answer('approve')
  assert.equal((await w.sent('PayPal 5XK12345', undefined, PARTNER)).status, 403)
  assert.equal((await w.sent('PayPal 5XK12345', undefined, null)).status, 401)
  assert.equal((await w.answer('pay')).status, 400)
  assert.deepEqual(w.payouts(), [['approved', 4000]])
})

test('turning one down gives the money back, and they can ask again', async () => {
  const w = world([[4000, 90]])
  await w.ask()
  assert.equal((await w.answer('reject')).status, 200)
  assert.equal((await w.money()).availableCents, 4000)
  assert.equal((await w.answer('approve')).status, 409, 'an answered request stays answered')
  assert.equal((await w.ask()).status, 200)
  await w.answer('approve')
  assert.deepEqual(w.payouts(), [['rejected', 4000], ['approved', 4000]])
  assert.equal((await w.money()).availableCents, 0)
})

test('a request for more than was earned is never approved', async () => {
  for (const amount_cents of [50000, 4001, 0, -100]) {
    const w = world([[4000, 90]])
    w.db.tables.affiliate_payouts.push({ id: 'p-x', affiliate_id: 'prof-1', amount_cents, status: 'requested' })
    assert.equal((await w.answer('approve')).status, 409, `${amount_cents}`)
    assert.deepEqual([w.payouts(), w.mail], [[['requested', amount_cents]], []])
  }
  const reversed = world([[4000, 90]])
  await reversed.ask()
  reversed.db.tables.affiliate_conversions[0].status = 'reversed'
  assert.equal((await reversed.answer('approve')).status, 409, 'nor one whose commission was taken back meanwhile')
})

test('only the admin answers', async () => {
  const w = world([[4000, 90]])
  await w.ask()
  assert.equal((await w.answer('approve', undefined, PARTNER)).status, 403)
  assert.equal((await w.answer('approve', undefined, null)).status, 401)
  assert.deepEqual(w.payouts(), [['requested', 4000]])
})

test("when the balance can't be read, nothing is asked for or approved", async () => {
  for (const table of ['affiliate_conversions', 'affiliate_payouts']) {
    const w = world([[4000, 90]])
    w.fail[`select ${table}`] = true
    assert.equal((await w.ask()).status, 503, table)
    assert.deepEqual([w.payouts(), w.mail], [[], []])
  }
  const w = world([[4000, 90]])
  await w.ask()
  w.fail['select affiliate_conversions'] = true
  assert.equal((await w.answer('approve')).status, 503)
  assert.deepEqual(w.payouts(), [['requested', 4000]])
})

test('through 3,000 random steps, nobody is ever paid more than they earned', async () => {
  let seed = 20261224
  let paidOut = 0
  const roll = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n) }
  for (let run = 0; run < 10; run++) {
    const w = world([])
  // Their tax form is in, or the payouts would stop at $600.
  w.profile.w9_submitted = true
    let sent = 0
    w.db.tables.referral_conversions = Array.from({ length: 6 }, (_, i) => ({ id: `r-${i}`, affiliate_user_id: 'partner', referred_user_id: `b-${i}`, status: 'pending', converted_at: ago(100) }))
    let invoices = 0, expected = 0
    for (let step = 0; step < 300; step++) {
      const move = roll(8)
      if (move <= 2) {
        const id = move === 2 && invoices ? `in_${1 + roll(invoices)}` : `in_${++invoices}`
        const isNew = !w.db.tables.affiliate_conversions.some(c => c.stripe_session_id === id)
        const pay = () => creditPartnerCommission(w.db, { buyerUserId: `b-${Number(id.slice(3)) % 6}`, amountCents: 8000, sourceId: id, kind: 'subscription' })
        await Promise.all([pay(), pay()])
        if (isNew) expected += 2400
      }
      if (move === 3) for (const c of w.db.tables.affiliate_conversions) if (roll(2)) c.converted_at = ago(60 + 1 + roll(200))
      if (move === 4) await Promise.all([w.ask(), w.ask()])
      if (move === 5 && w.payouts().length) await Promise.all([w.answer('approve'), w.answer(roll(2) ? 'approve' : 'reject')])
      if (move === 6 && w.payouts().length) await w.answer('reject')
      if (move === 7 && w.payouts().length) {
        const p = w.db.tables.affiliate_payouts.at(-1), was = p.status, tr = `tr_${run}x${step}`
        w.transfers[tr] = { amount: p.amount_cents }
        const [paid, back] = (await Promise.all([w.sent(tr), roll(3) ? w.sent(tr) : w.answer('not_sent')])).map(r => r.status)
        assert.deepEqual([paid, back].filter(s => s === 200).length, was === 'approved' ? 1 : 0, `run ${run} step ${step}: ${was}`)
        if (p.status === 'paid' && was === 'approved') sent += p.amount_cents
      }

      const past = w.db.tables.affiliate_conversions.filter(c => Date.parse(c.converted_at) < Date.now() - 60 * 86_400_000).reduce((s, c) => s + c.commission_cents, 0)
      const spent = w.db.tables.affiliate_payouts.filter(p => p.status !== 'rejected').reduce((s, p) => s + p.amount_cents, 0)
      const m = await w.money()
      assert.ok(spent <= past, `run ${run} step ${step}: ${spent} asked for, ${past} earned past the hold`)
      assert.deepEqual([m.earnedCents, m.balanceCents, m.availableCents, m.paidOutCents], [expected, past - spent, past - spent, sent], `run ${run} step ${step}`)
      assert.ok(w.payouts().filter(([s]) => s === 'requested' || s === 'approved').length <= 1, `run ${run} step ${step}: one open request`)
    }
    const approved = w.db.tables.affiliate_payouts.filter(p => p.approved_at).length
    assert.equal(w.mailTo(PARTNER.email).filter(s => /approved/.test(s)).length, approved, 'one approval email for each')
    assert.equal(w.mailTo(PARTNER.email).filter(s => /was sent/.test(s)).length, w.payouts().filter(([s]) => s === 'paid').length, 'one email for each transfer')
    paidOut += approved
  }
  assert.ok(paidOut > 20, `only ${paidOut} payouts in all, too few to prove anything`)
})

// ── What each screen is told ────────────────────────────────────────────────

const STATS = 'app/api/partners/stats/route.ts'

test("a partner's dashboard, the admin list and the leaderboard say the same as the ledger", async () => {
  const w = world([[3000, 61], [5000, 5]])
  await w.ask()
  await w.answer('approve')
  const before = (await w.get(PARTNER, STATS)).body.profile
  assert.deepEqual([before.on_the_way_cents, before.paid_out_cents], [3000, 0], 'approved is on its way, not paid')
  w.transfers.tr_1 = { amount: 3000 }
  await w.sent('tr_1')
  const mine = (await w.get(PARTNER, STATS)).body.profile
  const want = { on_the_way_cents: 0, total_earnings_cents: 8000, lifetime_earnings_cents: 8000, held_cents: 5000, available_balance_cents: 0, paid_out_cents: 3000, active_referral_count: 2, commission_rate: 0.3 }
  for (const [k, v] of Object.entries(want)) assert.equal(mine[k], v, k)

  const list = (await w.get(ADMIN, STATS, '/?admin=true')).body.affiliates
  assert.deepEqual(list.map(a => [a.id, a.lifetime_earnings_cents, a.available_balance_cents, a.active_referral_count]).sort(), [['prof-1', 8000, 0, 2], ['prof-2', 0, 0, 0]])

  const board = (await w.get(PARTNER, 'app/api/partners/leaderboard/route.ts')).body
  assert.deepEqual([board.leaderboard[0].total_earnings_cents, board.leaderboard[0].active_referral_count], [8000, 2])

  const old = 'app/api/affiliate/stats/route.ts'
  const me = (await w.get(PARTNER, old)).body.affiliate
  assert.deepEqual([me.total_earnings_cents, me.held_cents, me.active_referral_count], [8000, 5000, 2])
  const apps = (await w.get(ADMIN, old, '/?admin=true')).body.applications
  assert.deepEqual([apps[0].total_earnings, apps[0].active_referral_count], [80, 2], 'the 999 left in the old column is not shown')
})

test("figures that can't be read are an error, never $0", async () => {
  for (const [file, who, path] of [[STATS, PARTNER, '/'], [STATS, ADMIN, '/?admin=true'], [STATS, ADMIN, '/?admin=true&type=revenue'], ['app/api/partners/leaderboard/route.ts', PARTNER, '/'], ['app/api/affiliate/stats/route.ts', PARTNER, '/'], ['app/api/affiliate/stats/route.ts', ADMIN, '/?admin=true']]) {
    const w = world([[3000, 61]])
    w.fail['select affiliate_conversions'] = true
    const res = await w.get(who, file, path)
    assert.equal(res.status, 503, `${file} ${path}`)
    assert.ok(res.body.error, `${file} ${path}`)
  }
})

// ── Refunds and chargebacks ─────────────────────────────────────────────────

test('a refunded payment cancels its commission, whole or in part, and no other', async () => {
  const w = world([[3000, 90], [2500, 90], [1000, 90]])
  w.charges.in_0 = { amount_refunded: 9000 }
  w.charges.in_2 = { amount_refunded: 1 }
  w.db.tables.referral_conversions[0].total_earned = 30
  assert.deepEqual(await w.refunds(), { checked: 3, canceled: [{ sourceId: 'in_0', cents: 3000 }, { sourceId: 'in_2', cents: 1000 }], restored: [] })
  const m = await w.money()
  assert.deepEqual([m.earnedCents, m.availableCents], [2500, 2500])
  assert.equal(w.db.tables.referral_conversions[0].total_earned, 0, 'the referral screens follow')
  assert.deepEqual((await w.refunds()).canceled, [], 'said once')
})

test('a credit pack is looked up by its checkout', async () => {
  const w = world([[3000, 90]])
  w.db.tables.affiliate_conversions[0].stripe_session_id = 'cs_1'
  w.charges.cs_1 = { amount_refunded: 999 }
  assert.deepEqual((await w.refunds()).canceled, [{ sourceId: 'cs_1', cents: 3000 }])
})

test('a chargeback cancels it, and winning the chargeback gives it back', async () => {
  const w = world([[3000, 90]])
  w.charges.in_0 = { disputed: true }
  w.disputes.ch_in_0 = [{ status: 'needs_response' }]
  assert.equal((await w.refunds()).canceled.length, 1)
  assert.equal((await w.money()).availableCents, 0)
  w.disputes.ch_in_0 = [{ status: 'lost' }]
  assert.deepEqual((await w.refunds()).restored, [])
  w.disputes.ch_in_0 = [{ status: 'won' }]
  assert.deepEqual((await w.refunds()).restored, [{ sourceId: 'in_0', cents: 3000 }])
  assert.equal((await w.money()).availableCents, 3000)
  w.disputes.ch_in_0 = []
  assert.equal((await w.refunds()).canceled.length, 1, 'a dispute we cannot see is never a win')
})

test('a commission taken away for another reason is never given back', async () => {
  const w = world([[3000, 90], [3000, 90]])
  w.db.tables.affiliate_conversions[0].status = 'forfeited'
  w.db.tables.affiliate_conversions[1].status = 'reversed'
  assert.deepEqual(await w.refunds(), { checked: 1, canceled: [], restored: [] })
  assert.equal((await w.money()).earnedCents, 0)
})

test('asking looks at every payment first, so a refund is never asked for', async () => {
  const w = world([[3000, 90], [3000, 400]])
  w.charges.in_1 = { amount_refunded: 1 }
  assert.equal((await w.refunds()).checked, 1, 'the daily check reads the recent ones')
  assert.equal((await w.ask()).status, 200)
  assert.deepEqual(w.payouts(), [['requested', 3000]])
})

test('a refund after they asked stops the approval, and they can ask again for the right amount', async () => {
  const w = world([[3000, 90], [3000, 90]])
  await w.ask()
  w.charges.in_0 = { amount_refunded: 9000 }
  const res = await w.answer('approve')
  assert.equal(res.status, 409)
  assert.match(res.body.error, /refunded/)
  assert.deepEqual(w.payouts(), [['requested', 6000]])
  assert.equal((await w.answer('reject')).status, 200)
  assert.equal((await w.ask()).status, 200)
  assert.deepEqual(w.payouts().at(-1), ['requested', 3000])
})

test('a refund after the money was sent comes off the next commissions', async () => {
  const w = world([[4000, 90]])
  await w.ask(); await w.answer('approve'); await w.sent('sent by bank on Jan 2')
  w.charges.in_0 = { amount_refunded: 1 }
  await w.refunds()
  assert.deepEqual([(await w.money()).balanceCents, (await w.money()).availableCents], [-4000, 0])
  w.db.tables.affiliate_conversions.push({ ...w.db.tables.affiliate_conversions[0], id: 'later', status: 'holding', commission_cents: 7000, stripe_session_id: 'in_later' })
  assert.equal((await w.money()).availableCents, 3000)
})

test('when Stripe or the ledger cannot answer, nothing is asked for, approved or called clean', async () => {
  const w = world([[4000, 90]])
  w.fail.refunds = true
  assert.equal((await w.ask()).status, 503)
  assert.deepEqual(w.payouts(), [])
  delete w.fail.refunds
  await w.ask()
  w.fail.refunds = true
  assert.equal((await w.answer('approve')).status, 503)
  assert.deepEqual(w.payouts(), [['requested', 4000]])
  await assert.rejects(w.refunds(), /Stripe is down/)
  delete w.fail.refunds
  w.charges.in_0 = { amount_refunded: 1 }
  w.fail['update affiliate_conversions'] = true
  await assert.rejects(w.refunds(), /affiliate_conversions/)
})

test('with no commissions Stripe is never asked, and the daily job runs the check', async () => {
  const w = world([])
  await cancelRefundedCommissions(w.db, () => { throw new Error('asked Stripe') }, { sinceDays: 130 })
  assert.match(readFileSync(join(repoRoot, 'lib/inngest-partner-check.ts'), 'utf8'), /cancelRefundedCommissions\(getSupabaseAdmin\(\), getStripe, \{ sinceDays: DAILY_LOOK_BACK_DAYS \}\)/)
})

// ── Closing payouts again ───────────────────────────────────────────────────

test('while payouts are closed, nobody can ask for one and none can be approved or sent', async () => {
  const w = world([[9000, 90]], { open: false })
  const asked = await w.ask()
  assert.deepEqual([asked.status, asked.body.error], [403, 'Not open yet.'])
  assert.deepEqual(w.payouts(), [])

  // Requests from before a closing: they can only be turned down.
  w.db.tables.affiliate_payouts.push(
    { id: 'p-1', affiliate_id: 'prof-1', amount_cents: 4000, status: 'requested', requested_at: ago(1), stripe_account_id: 'acct_1' },
    { id: 'p-2', affiliate_id: 'prof-1', amount_cents: 5000, status: 'approved', requested_at: ago(1), stripe_account_id: 'acct_1' },
  )
  w.transfers.tr_real = { amount: 5000 }
  assert.equal((await w.answer('approve', 'p-1')).status, 403)
  assert.equal((await w.sent('tr_real', 'p-2')).status, 403)
  assert.deepEqual(w.payouts(), [['requested', 4000], ['approved', 5000]])
  assert.equal((await w.money()).availableCents, 0)
  assert.equal((await w.answer('reject', 'p-1')).status, 200)
  assert.equal((await w.answer('not_sent', 'p-2')).status, 200)
  assert.deepEqual(w.payouts(), [['rejected', 4000], ['rejected', 5000]])
  assert.equal((await w.money()).availableCents, 9000)
  assert.deepEqual(w.mail, [])
})

test('closing payouts never stops a commission from being recorded', () => {
  for (const file of ['lib/partner-commission.ts', 'lib/partner-commission-check.ts', 'lib/affiliate-balance.ts', 'app/api/stripe/webhook/route.ts']) {
    assert.doesNotMatch(readFileSync(join(repoRoot, file), 'utf8'), /PAYOUTS_OPEN/, file)
  }
})

test('every page, email and language says the same three rules', () => {
  const { PAYOUT_HOLD_DAYS: days, MIN_PAYOUT_CENTS, PAYOUT_NOTE, REFUND_NOTE } = rules
  const minimum = `$${MIN_PAYOUT_CENTS / 100}`
  for (const part of [`${days} days`, minimum, 'by hand']) assert.ok(PAYOUT_NOTE.includes(part), part)
  assert.match(REFUND_NOTE, /refunded or charged back.*canceled/)

  // Rules we dropped or never had.
  const WRONG = /weekly payout|\b30[- ]day (hold|window)|held (for )?30|paid (out )?via Stripe|via Stripe Connect|direct (bank )?deposit|payout cycle|payout deadline|payouts (aren't|are not) open|once payouts open|before payouts open/i
  for (const old of ['Weekly payouts', 'subject to a 30-day hold period', "Payouts aren't open yet", '$25 minimum once payouts open']) assert.match(old, WRONG)
  const places = ['app/affiliate/page.tsx', 'app/affiliates/page.tsx', 'app/partners/page.tsx', 'app/partners/dashboard/page.tsx', 'app/partners/onboarding/page.tsx', 'lib/partner-agreement.ts', 'app/terms/page.tsx', 'app/faq/page.tsx', 'app/support/page.tsx', 'lib/emails/affiliateEmails.ts', 'lib/emails/partner-welcome.ts', 'lib/blog/static-posts.ts']
  for (const file of places) {
    // The dashboards keep one short label for a day payouts are closed.
    const text = readFileSync(join(repoRoot, file), 'utf8').split('\n').filter(line => !/PAYOUTS_OPEN \?|sub: "Payouts aren't open yet"/.test(line)).join('\n')
    assert.equal(text.match(WRONG)?.[0], undefined, file)
  }
  const terms = readFileSync(join(repoRoot, 'app/terms/page.tsx'), 'utf8')
  for (const part of ['held for {PAYOUT_HOLD_DAYS} days', 'MIN_PAYOUT_CENTS / 100', 'cancels its commission', 'by hand', 'do not expire', 'plan is not required']) assert.ok(terms.includes(part), part)
  // Two terms dropped on Jan 1, 2027: nothing ever did either one.
  assert.doesNotMatch(terms, /older than 90 days|held more than 90 days|maintain an active paid/)

  const files = readdirSync(join(repoRoot, 'messages'))
  assert.equal(files.length, 9)
  const answers = new Set()
  for (const file of files) {
    const { benefit7, faq1_a } = JSON.parse(readFileSync(join(repoRoot, 'messages', file), 'utf8')).affiliates
    for (const text of [benefit7, faq1_a]) {
      assert.ok(text.includes(String(days)) && text.includes(minimum), `${file}: ${text}`)
      assert.doesNotMatch(text, /\b30\b/, file)
    }
    answers.add(faq1_a)
  }
  assert.equal(answers.size, 9, 'each in its own language')
})

test('the money is kept in one place', () => {
  const hits = execFileSync('git', ['grep', '-nE', 'unpaid_earnings|deductAffiliateEarnings|getAffiliateAvailableBalanceCents', '--', 'app', 'lib', 'components'], { cwd: repoRoot, encoding: 'utf8' }).trim().split('\n')
  assert.deepEqual(hits.filter(h => !h.startsWith('lib/affiliate-balance.ts:')), [], 'a second copy of the balance is back')
})

test('from $600 a payout waits for the tax form, when it is asked for and when it is approved', async () => {
  const w = world([[60_000, 90]])
  const asked = await w.ask()
  assert.equal(asked.status, 403); assert.match(asked.body.error, /W-9/); assert.deepEqual(w.payouts(), [])
  w.profile.w9_submitted = true
  assert.equal((await w.ask()).status, 200)
  w.profile.w9_submitted = false
  const no = await w.answer('approve')
  assert.equal(no.status, 409); assert.deepEqual(w.payouts(), [['requested', 60_000]])
  w.profile.w9_submitted = true
  assert.equal((await w.answer('approve')).status, 200)
  assert.equal((await world([[59_999, 90]]).ask()).status, 200)
})

test('the form is asked for from what was really earned, and nothing takes the money', async () => {
  const w = world([[70_000, 90]])
  Object.assign(w.profile, { w9_submitted: false, w9_required: false })
  const req = { headers: { get: () => 'Bearer k' } }
  process.env.CRON_SECRET = 'k'; w.db.tables.affiliate_notifications = []
  const { GET } = loadWith('app/api/cron/w9-withholding-alerts/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => w.db }, resend: { Resend: class { emails = { send: async m => { w.mail.push(m); return {} } } } },
    '@/lib/mail': { REPLY_TO: 'r@example.com', logIfRejected: async (_l, p) => p },
  }, quiet)
  assert.equal((await GET(req)).body.newly_flagged, 1); assert.equal(w.profile.w9_required, true)
  w.profile.w9_withholding_started_at = ago(31)
  assert.equal((await GET(req)).body.alerts_sent, 1); assert.equal((await GET(req)).body.alerts_sent, 0, 'once')
  assert.match(w.mail.at(-1).subject, /Day 30/); assert.match(w.mail.at(-1).html, /\$700\.00/)
  w.profile.w9_withholding_started_at = ago(200)
  await GET(req); assert.equal((await w.money()).earnedCents, 70_000); assert.ok(!w.profile.w9_funds_forfeited)
})

