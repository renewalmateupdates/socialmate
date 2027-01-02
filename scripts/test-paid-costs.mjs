#!/usr/bin/env node
/**
 * What we pay for, and the word a week before one of them changes (lib/paid-costs.ts,
 * /api/cron/job-watch, Dec 25, 2026). A made-up database, mail service and Stripe.
 *
 *   node scripts/test-paid-costs.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

process.env.CRON_SECRET = 'secret'
process.env.NEXT_PUBLIC_APP_URL = 'https://app.test'
const quiet = { console: { ...console, log() {}, warn() {}, error() {} } }
const P = loadWith('lib/paid-costs.ts', {}, quiet)
const day = d => new Date(`${d}T13:30:00Z`)
const cost = (more = {}) => ({ name: 'Host', dollars: 20, every: 'month', next: '2027-01-19', ...more })
const listed = (costs, created_at = '2026-12-25T20:00:00Z') => ({ user_id: 'admin', event_type: 'paid_costs', metadata: { costs }, created_at })
const base = (events = [], fail) => fakeDb({ profiles: [{ id: 'admin', email: 'socialmatehq@gmail.com' }], usage_events: events, posts: [] }, { fail })

test('a list is refused with the reason, before it is saved', () => {
  assert.equal(P.wrongWith([cost(), cost({ every: 'year', then: 39, note: 'x' })]), null)
  assert.equal(P.wrongWith({}), 'it is not a list')
  for (const [bad, why] of [[{ name: ' ' }, /no name/], [{ dollars: '20' }, /no price/], [{ dollars: -1 }, /no price/], [{ then: NaN }, /no price/], [{ every: 'week' }, /neither/],
    [{ next: 'Jan 19' }, /no day/], [{ next: '2027-02-30' }, /no day/], [{ next: undefined }, /no day/]]) assert.match(P.wrongWith([cost(bad)]), why, JSON.stringify(bad))
})

test('a day that has passed moves to the next one, and a new price stays', () => {
  const next = (more, today) => { const c = P.upToDate(cost(more), day(today)); return [c.next, c.dollars, c.then] }
  assert.deepEqual(next({}, '2027-01-19'), ['2027-01-19', 20, undefined], 'on the day itself it is still to come')
  assert.deepEqual(next({}, '2027-01-20'), ['2027-02-19', 20, undefined])
  assert.deepEqual(next({ dollars: 1, then: 39 }, '2027-01-19'), ['2027-01-19', 1, 39])
  assert.deepEqual(next({ dollars: 1, then: 39 }, '2027-04-02'), ['2027-04-19', 39, undefined])
  assert.deepEqual(next({ every: 'year' }, '2027-01-20'), ['2028-01-19', 20, undefined])
  assert.deepEqual(next({ next: '2027-01-31' }, '2027-02-10'), ['2027-02-28', 20, undefined], 'February has no 31st')
  assert.deepEqual(next({ next: '2027-01-31' }, '2027-03-01'), ['2027-03-31', 20, undefined], 'and March has it again')
  assert.deepEqual(next({ every: 'year', next: '2028-02-29' }, '2028-03-01'), ['2029-02-28', 20, undefined])
})

test('the total counts a year as twelve months', () => {
  assert.equal(P.monthly([cost(), cost({ every: 'year', dollars: 12 })]), 21)
})

test('a week before, and only what is news', () => {
  const soon = (more, today) => P.dueSoon([cost(more)], day(today)).length === 1
  const jump = { dollars: 1, then: 39 }
  assert.equal(soon(jump, '2027-01-11'), false)
  assert.equal(soon(jump, '2027-01-12'), true)
  assert.equal(soon(jump, '2027-01-19'), true)
  assert.equal(soon({ every: 'year' }, '2027-01-15'), true)
  assert.equal(soon({ note: 'Cancel it first.' }, '2027-01-15'), true)
  assert.equal(soon({}, '2027-01-15'), false, 'the same amount every month is no news')
  assert.equal(soon({ then: 20 }, '2027-01-15'), false)
})

test('each charge is told once, with its price, its day and what to do', async () => {
  const db = base([listed([cost({ name: 'Old list' })], '2026-12-01T00:00:00Z'), listed([cost({ name: 'Shop <b>', dollars: 1, then: 39, note: 'Decide & act.' }), cost({ name: 'Domain', every: 'year', dollars: 41.71, next: '2027-01-14' }), cost()])])
  const first = await P.checkPaidCosts(db, 'https://app.test', day('2027-01-12'))
  assert.equal(first.mail.subject, 'Domain: $41.71 on January 14, 2027, and 1 more')
  assert.match(first.mail.html, /Shop &#60;b&#62;<\/strong>: \$39\.00 a month from January 19, 2027 \(now \$1\.00\)<br>Decide &#38; act\./)
  assert.match(first.mail.html, /Domain<\/strong>: \$41\.71 a year, next on January 14, 2027</)
  assert.doesNotMatch(first.mail.html, /Host|Old list/)
  assert.deepEqual((await P.checkPaidCosts(db, 'https://app.test', day('2027-01-12'))).due.length, 2, 'nothing is remembered until the email has gone')
  await first.remember()
  // The fake database stamps rows with today's date, so say when these were told.
  for (const r of db.tables.usage_events) if (r.event_type === 'paid_cost_told') { assert.equal(r.user_id, 'admin'); r.created_at = '2027-01-12T13:30:00Z' }
  assert.equal((await P.checkPaidCosts(db, 'https://app.test', day('2027-01-13'))).mail, null)
  assert.equal((await P.checkPaidCosts(db, 'https://app.test', day('2028-01-08'))).mail.subject, 'Domain: $41.71 on January 14, 2028', 'and again a year later')
})

test('no list means no email, and a list that can not be read is an error', async () => {
  assert.equal((await P.checkPaidCosts(base(), 'x', day('2027-01-12'))).mail, null)
  await assert.rejects(P.checkPaidCosts(base([], { 'select usage_events': true }), 'x', day('2027-01-12')), /not read/)
})

/** The daily check itself, with a list whose first charge is three days off. */
function watch({ mailFails = false, fail } = {}) {
  const next = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
  const db = base([listed([cost({ dollars: 1, then: 39, next })], new Date(Date.now() - 3_600_000).toISOString())], fail), mails = []
  const route = loadWith('app/api/cron/job-watch/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/allowances': { checkAllowances: async () => ({ mail: null, reached: [], unread: [], remember: async () => {} }) },
    '@/lib/job-heartbeat': { lateJobs: async () => [], lateJobsEmail: () => null },
    // On its own in test-money-check.mjs.
    '@/lib/money-check': { checkMoney: async () => ({}), moneyCheckEmail: () => null },
    '@/lib/stripe': { getStripe: () => null, stripe: { subscriptions: { list: async () => ({ has_more: false, data: [] }) } } },
    '@/lib/mail': { sendMailOrThrow: async m => { if (mailFails) throw new Error('refused'); mails.push(m) } },
  }, quiet)
  return { db, mails, next, run: () => route.GET({ headers: { get: () => 'Bearer secret' } }) }
}

test('the daily check sends it, and does not send it again tomorrow', async () => {
  const w = watch(), res = await w.run()
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.paid, [`Host ${w.next}`])
  assert.equal(w.mails.length, 1)
  assert.equal(w.mails[0].to, 'socialmatehq@gmail.com')
  assert.deepEqual((await w.run()).body.paid, [])
  assert.equal(w.mails.length, 1)
})

test('an email that did not go is tried again, and the check turns red', async () => {
  const w = watch({ mailFails: true })
  assert.equal((await w.run()).status, 500)
  assert.equal(w.db.tables.usage_events.filter(r => r.event_type === 'paid_cost_told').length, 0)
})

test('what Stripe kept is its own number, and money that went out is not counted as taken', async () => {
  const rows = [{ type: 'charge', currency: 'usd', amount: 800, fee: 59 }, { type: 'payment', currency: 'usd', amount: 500, fee: 45 }, { type: 'stripe_fee', currency: 'usd', amount: -10, fee: 0 },
    { type: 'refund', currency: 'usd', amount: -800, fee: 0 }, { type: 'charge', currency: 'eur', amount: 9900, fee: 300 }]
  let asked
  const stripe = { balanceTransactions: { list: q => { asked = q; return (async function* () { yield* rows })() } } }
  const got = await P.stripeFees(stripe, day('2026-12-25'))
  assert.deepEqual([got.taken.toFixed(2), got.fees.toFixed(2)], ['13.00', '1.04'])
  assert.equal(asked.created.gte, Date.UTC(2026, 11, 1) / 1000)
})

test('the list itself is nowhere in this repository', () => {
  const script = readFileSync(join(repoRoot, 'scripts/paid-costs.mjs'), 'utf8')
  assert.match(script, /wrongWith\(costs\)/)
  assert.doesNotMatch(script, /dollars:/)
})
