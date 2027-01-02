import type Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'
import { rowIdFor } from '@/lib/affiliate-balance'
import { COMMISSION_PRICE_IDS } from '@/lib/partner-commission-check'
import { soldAs } from '@/lib/one-plan'
import { normalizePlan } from '@/lib/plan'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

/**
 * Stripe against our own books, once a day (/api/cron/job-watch) and on request
 * (/api/admin/money-check). Stripe is the record of what was paid. Three questions:
 *
 *  1. Does Stripe reach us? A plan starts only when its message arrives.
 *  2. Does everyone who pays have what they paid for?
 *  3. Is SM-Give's share of every payment booked, once, and lowered by refunds?
 *
 * The third is put right here. The webhook books a share with no check on whether
 * it was booked before, throws the error away when it isn't saved, and never hears
 * of a refund; and until Jan 1, 2027 the story page's donations, half of which it
 * promised to SM-Give, were never booked at all. The first two are only reported.
 */

/** SM-Give's part of each kind of payment, as the pages and the Terms say it. */
export const GIVE_RATE = { subscription: 0.02, support: 0.5, donation: 1 } as const

/** Everything app/api/stripe/webhook/route.ts acts on. */
export const NEEDED_EVENTS = ['checkout.session.completed', 'customer.subscription.updated', 'customer.subscription.deleted', 'invoice.payment_succeeded']

/** Chargebacks arrive within about 120 days. */
export const GIVE_LOOK_BACK_DAYS = 130
const HOUR = 3_600_000

export type MoneyStripe = Pick<Stripe, 'invoices' | 'checkout' | 'subscriptions' | 'webhookEndpoints' | 'events'>

// ── 1. Does Stripe reach us? ────────────────────────────────────────────────

export async function webhookProblems(stripe: MoneyStripe, appUrl: string, now = Date.now()): Promise<string[]> {
  const url = `${appUrl}/api/stripe/webhook`
  const { data: endpoints } = await stripe.webhookEndpoints.list({ limit: 100 })
  const ours = endpoints.filter(e => e.url.replace('://www.', '://') === url.replace('://www.', '://') && e.status === 'enabled')
  if (ours.length === 0) return [`Stripe has no working address for us (${url}), so a paid plan never starts.`]
  const problems: string[] = []
  const missing = NEEDED_EVENTS.filter(t => !ours.some(e => e.enabled_events.includes('*') || e.enabled_events.includes(t)))
  if (missing.length) problems.push(`Stripe isn't told to send us ${missing.join(', ')}.`)
  // An hour leaves room for Stripe's own first retries.
  const { data: events } = await stripe.events.list({ types: NEEDED_EVENTS, created: { gte: Math.floor((now - 7 * 24 * HOUR) / 1000), lte: Math.floor((now - HOUR) / 1000) }, limit: 100 })
  const waiting = events.filter(e => e.pending_webhooks > 0)
  if (waiting.length) problems.push(`${waiting.length} of the last ${events.length} payment messages from Stripe were not accepted by us.`)
  return problems
}

// ── 2. Does everyone who pays have what they paid for? ──────────────────────

/** Subscription ids only: a customer's address doesn't need to sit in an email. */
export async function paidWithoutPlan(db: SupabaseClient, stripe: MoneyStripe): Promise<string[]> {
  const wrong: string[] = []
  const settings = await selectAll<{ user_id: string; plan: string | null; stripe_subscription_id: string | null }>('user_settings', () =>
    db.from('user_settings').select('user_id, plan, stripe_subscription_id').order('user_id'))
  for (const status of ['active', 'trialing'] as const) {
    for await (const sub of stripe.subscriptions.list({ status, limit: 100 })) {
      const plan = sub.items.data.map(i => soldAs(i.price.id)).find(s => s?.kind === 'plan')
      if (!plan) continue
      const who = settings.find(s => s.stripe_subscription_id === sub.id) ?? settings.find(s => s.user_id === sub.metadata?.user_id)
      const has = normalizePlan(who?.plan ?? null), wants = normalizePlan(plan.name.toLowerCase())
      // Agency where Pro was paid is someone we upgraded by hand.
      if (!who || (has !== wants && !(wants === 'pro' && has === 'agency'))) wrong.push(sub.id)
    }
  }
  return wrong
}

// ── 3. SM-Give's share ──────────────────────────────────────────────────────

interface Due { keys: string[]; source: string; gross: number; rate: number; refunded: number; at: number; userId: string | null }
interface Booked { id: string; stripe_session_id: string | null; gross_cents: number; give_cents: number }

const refundedOf = (charge: Stripe.Charge | null | undefined, gross: number) =>
  !charge ? 0 : charge.disputed ? gross : Math.min(gross, charge.amount_refunded ?? 0)

async function giveDue(stripe: MoneyStripe, since: number): Promise<Due[]> {
  const created = { gte: Math.floor(since / 1000) }
  const due: Due[] = []
  const sessionOfInvoice = new Map<string, string>()
  for await (const s of stripe.checkout.sessions.list({ status: 'complete', created, limit: 100, expand: ['data.payment_intent.latest_charge'] })) {
    const invoice = typeof s.invoice === 'string' ? s.invoice : s.invoice?.id
    if (invoice) sessionOfInvoice.set(invoice, s.id)
    const gross = s.amount_total ?? 0
    // Known by where it goes back to as well, because these had no name before Jan 1, 2027.
    const support = s.metadata?.type === 'support' || (s.mode === 'payment' && Boolean(s.success_url?.includes('/story?donated=true')))
    if (s.payment_status !== 'paid' || gross <= 0 || (!support && s.metadata?.type !== 'donation')) continue
    const charge = (s.payment_intent as Stripe.PaymentIntent | null)?.latest_charge as Stripe.Charge | null | undefined
    due.push({ keys: [s.id], source: 'donation', gross, rate: support ? GIVE_RATE.support : GIVE_RATE.donation, refunded: refundedOf(charge, gross), at: s.created, userId: s.metadata?.user_id ?? null })
  }
  for await (const invoice of stripe.invoices.list({ status: 'paid', created, limit: 100, expand: ['data.subscription', 'data.charge'] })) {
    // The shape of the API version lib/stripe.ts pins, which the package's types have moved on from.
    const { subscription, charge } = invoice as unknown as { subscription: Stripe.Subscription | null; charge: Stripe.Charge | null }
    // RenewalMate bills through this Stripe account too.
    if (!(invoice.amount_paid > 0) || !subscription?.items.data.some(i => COMMISSION_PRICE_IDS.has(i.price.id))) continue
    // The webhook books a first payment under its checkout, and a renewal under its invoice.
    const session = sessionOfInvoice.get(invoice.id!)
    due.push({
      keys: [invoice.id!, ...(session ? [session] : [])], source: invoice.billing_reason === 'subscription_create' ? 'subscription' : 'subscription_renewal',
      gross: invoice.amount_paid, rate: GIVE_RATE.subscription, refunded: refundedOf(charge, invoice.amount_paid),
      at: invoice.status_transitions?.paid_at ?? invoice.created, userId: subscription.metadata?.user_id ?? null,
    })
  }
  return due
}

export interface GiveCheck { payments: number; booked: number; lowered: number; doubled: number; changedCents: number }

/** Books a share that is missing, lowers one whose payment was given back, and takes away a second row for the same payment. */
export async function putGiveRight(db: SupabaseClient, stripe: MoneyStripe, since: number): Promise<GiveCheck> {
  const due = await giveDue(stripe, since)
  const rows = await selectAll<Booked>('sm_give_allocations', () =>
    oldestFirst(db.from('sm_give_allocations').select('id, stripe_session_id, gross_cents, give_cents')))
  const result: GiveCheck = { payments: due.length, booked: 0, lowered: 0, doubled: 0, changedCents: 0 }
  const must = (what: string, error: { message: string } | null) => { if (error) throw new Error(`sm_give_allocations ${what}: ${error.message}`) }

  for (const d of due) {
    const want = Math.floor((d.gross - d.refunded) * d.rate)
    const [first, ...extra] = rows.filter(r => r.stripe_session_id && d.keys.includes(r.stripe_session_id))
    for (const r of extra) {
      must('delete', (await db.from('sm_give_allocations').delete().eq('id', r.id)).error)
      result.doubled++; result.changedCents -= r.give_cents
    }
    if (!first) {
      if (want <= 0) continue
      const { error } = await db.from('sm_give_allocations').insert({
        // The id comes from the payment, so two checks at once can't book it twice.
        id: rowIdFor(`sm-give ${d.keys[0]}`), source: d.source, gross_cents: d.gross, give_cents: want,
        stripe_session_id: d.keys[0], user_id: null, created_at: new Date(d.at * 1000).toISOString(),
      })
      if (error?.code === '23505') continue
      must('insert', error)
      result.booked++; result.changedCents += want
    } else if (d.refunded > 0 && first.give_cents > want) {
      must('update', (await db.from('sm_give_allocations').update({ give_cents: want }).eq('id', first.id)).error)
      result.lowered++; result.changedCents -= first.give_cents - want
    }
  }
  return result
}

// ── All three ───────────────────────────────────────────────────────────────

export interface MoneyCheck { webhook: string[]; withoutPlan: string[]; give: GiveCheck | null; unread: string[] }

/** Each on its own, so one that can't be read doesn't keep the others from being told. */
export async function checkMoney(db: SupabaseClient, stripe: MoneyStripe, appUrl: string, days = GIVE_LOOK_BACK_DAYS): Promise<MoneyCheck> {
  const result: MoneyCheck = { webhook: [], withoutPlan: [], give: null, unread: [] }
  const ask = async (name: string, run: () => Promise<void>) => {
    try { await run() } catch (err) {
      console.error(`[money-check] ${name}:`, err instanceof Error ? err.message : err)
      result.unread.push(name)
    }
  }
  await ask('whether Stripe reaches us', async () => { result.webhook = await webhookProblems(stripe, appUrl) })
  await ask('who has paid', async () => { result.withoutPlan = await paidWithoutPlan(db, stripe) })
  await ask("SM-Give's share", async () => { result.give = await putGiveRight(db, stripe, Date.now() - days * 24 * HOUR) })
  return result
}

/** Null on a day with nothing to do. A share put right by itself is not worth an email. */
export function moneyCheckEmail(check: MoneyCheck): { subject: string; html: string } | null {
  const lines = [
    ...check.webhook,
    ...check.withoutPlan.map(id => `Someone is paying and doesn't have their plan: <a href="https://dashboard.stripe.com/subscriptions/${id}">${id}</a>`),
    ...check.unread.map(name => `Couldn't check ${name} today.`),
  ]
  if (lines.length === 0) return null
  return {
    subject: check.withoutPlan.length ? 'Someone paid and did not get their plan' : check.webhook.length ? "Stripe's messages are not reaching SocialMate" : 'The daily money check could not finish',
    html: `<p>The daily check compared Stripe with our own records.</p><ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul>`,
  }
}
