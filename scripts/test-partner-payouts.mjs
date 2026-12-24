#!/usr/bin/env node
/**
 * Partner payouts: what can be asked for, what can be approved, and what every
 * partner screen says about it (Dec 24, 2026). Runs the real routes against a
 * made-up database. The recording side is in test-partner-commission.mjs.
 *
 *   node scripts/test-partner-payouts.mjs
 */
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const quiet = { console: { ...console, log() {}, warn() {}, error() {} } }
const { creditPartnerCommission } = loadWith('lib/partner-commission.ts', {}, quiet)
const { partnerMoney } = loadWith('lib/affiliate-balance.ts', {}, quiet)

const ago = days => new Date(Date.now() - days * 86_400_000).toISOString()
const PARTNER = { id: 'partner', email: 'partner@example.com' }
const ADMIN = { id: 'admin', email: 'socialmatehq@gmail.com' }

/** One partner with these commissions, each [cents, days ago], and the routes they and the admin call. */
function world(commissions = [], { status = 'active' } = {}) {
  const fail = {}
  const profile = { id: 'prof-1', user_id: 'partner', email: PARTNER.email, full_name: 'Pat', status, stripe_account_id: 'acct_1', leaderboard_opt_in: true, display_name: 'Pat', created_at: ago(200) }
  const db = fakeDb({
    affiliates: [{ id: 'aff-1', user_id: 'partner', status: 'active', commission_rate: 0.3, active_referral_count: 7, applied_at: ago(200), joined_at: ago(200), reviewed_at: ago(200), unpaid_earnings: 999, total_earnings: 999 }],
    affiliate_profiles: [profile, { id: 'prof-2', user_id: 'someone', email: 's@example.com', status: 'active', created_at: ago(100) }],
    affiliate_conversions: commissions.map(([commission_cents, days], i) => ({ id: `c-${i}`, affiliate_id: 'prof-1', referred_user_id: `buyer-${i}`, amount_cents: commission_cents * 3, commission_cents, commission_rate: 0.3, status: 'holding', event_type: 'renewal', converted_at: ago(days), created_at: ago(days) })),
    affiliate_payouts: [],
    referral_conversions: commissions.map((_, i) => ({ id: `r-${i}`, affiliate_user_id: 'partner', referred_user_id: `buyer-${i}`, status: 'locked', converted_at: ago(150), created_at: ago(150) })),
  }, { fail, unique: { affiliate_conversions: ['id'], affiliate_payouts: ['id'] } })
  // The payout list and the approval read the partner through the payout.
  const from = db.from
  db.from = table => { if (table === 'affiliate_payouts') for (const p of db.tables.affiliate_payouts) p.affiliate_profiles = db.tables.affiliate_profiles.find(x => x.id === p.affiliate_id); return from(table) }

  const mail = []
  let user = null
  const route = file => loadWith(file, {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) },
    '@supabase/ssr': { createServerClient: () => db },
    '@supabase/supabase-js': { createClient: () => db },
    resend: { Resend: class { emails = { send: async m => { mail.push(m); return {} } } } },
    '@/lib/stripe': { stripe: {} },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/mail': { REPLY_TO: 'r@example.com', logIfRejected: async (_l, p) => p },
  }, quiet)
  const payout = route('app/api/partners/payout/route.ts')
  const call = (who, handler, path, body) => { user = who; return handler({ url: `http://site${path}`, nextUrl: new URL(`http://site${path}`), json: async () => body }) }
  return {
    db, fail, mail, profile,
    ask: () => call(PARTNER, payout.POST, '/'),
    answer: (action, id = db.tables.affiliate_payouts.at(-1).id, who = ADMIN) => call(who, payout.PATCH, '/', { id, action }),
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
  assert.deepEqual([m.paidOutCents, m.availableCents, m.earnedCents], [4000, 0, 4000])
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
      if (move === 7) for (const p of w.db.tables.affiliate_payouts) if (p.status === 'approved') p.status = 'paid'

      const past = w.db.tables.affiliate_conversions.filter(c => Date.parse(c.converted_at) < Date.now() - 60 * 86_400_000).reduce((s, c) => s + c.commission_cents, 0)
      const spent = w.db.tables.affiliate_payouts.filter(p => p.status !== 'rejected').reduce((s, p) => s + p.amount_cents, 0)
      const m = await w.money()
      assert.ok(spent <= past, `run ${run} step ${step}: ${spent} asked for, ${past} earned past the hold`)
      assert.deepEqual([m.earnedCents, m.balanceCents, m.availableCents], [expected, past - spent, past - spent], `run ${run} step ${step}`)
      assert.ok(w.payouts().filter(([s]) => s === 'requested' || s === 'approved').length <= 1, `run ${run} step ${step}: one open request`)
    }
    const approved = w.payouts().filter(([s]) => s !== 'rejected' && s !== 'requested').length
    assert.equal(w.mailTo(PARTNER.email).filter(s => /approved/.test(s)).length, approved, 'one approval email for each')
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
  const mine = (await w.get(PARTNER, STATS)).body.profile
  const want = { total_earnings_cents: 8000, lifetime_earnings_cents: 8000, held_cents: 5000, available_balance_cents: 0, paid_out_cents: 3000, active_referral_count: 2, commission_rate: 0.3 }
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

test('the money is kept in one place', () => {
  const hits = execFileSync('git', ['grep', '-nE', 'unpaid_earnings|deductAffiliateEarnings|getAffiliateAvailableBalanceCents', '--', 'app', 'lib', 'components'], { cwd: repoRoot, encoding: 'utf8' }).trim().split('\n')
  assert.deepEqual(hits.filter(h => !h.startsWith('lib/affiliate-balance.ts:')), [], 'a second copy of the balance is back')
})
