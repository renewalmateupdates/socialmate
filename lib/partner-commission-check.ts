import type Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'
import { creditPartnerCommission, invoiceCommissionBase, ledgerRowId, recordCodeReferral } from '@/lib/partner-commission'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

/**
 * Payments by referred customers that never reached the commission ledger.
 *
 * The webhook answers Stripe with a 200 even when a commission couldn't be saved,
 * so that a hiccup there never fails the payment itself. Stripe then never sends
 * it again, and nobody would know. Once a day this reads the last weeks of
 * payments from Stripe, which is the record of what was really paid, and saves a
 * missing one through the same function the webhook uses.
 *
 * It never makes money owed that wasn't: a payment counts only if Stripe has it as
 * paid, it wasn't refunded or disputed, and it came after the customer became this
 * partner's referral and after the partner was last approved or reactivated.
 */

/** A failed card is tried again for weeks before an invoice is paid, so a week would miss some. */
const LOOK_BACK_DAYS = 35
const ID_BATCH = 100

// The same prices and rates as the webhook. scripts/test-partner-commission.mjs holds the two lists together.
export const COMMISSION_PRICE_IDS = new Set([
  'price_1U3jSI7OMwDowUuUm0oMEpiT', 'price_1U3jSJ7OMwDowUuUjK3igDLr', // Pro, Agency
  'price_1U3jSJ7OMwDowUuUO3utSP0R', 'price_1U3jSJ7OMwDowUuUTMLaC9Fu', // Pro, Agency by the year
  'price_1T9S2v7OMwDowUuULHznqUD5', 'price_1TFMHp7OMwDowUuUgeLAeJNY', // the same four before Aug 2026
  'price_1TFMHx7OMwDowUuUl9PqWxMs', 'price_1TFMI07OMwDowUuUoHfKJEpo',
  'price_1TFMHt7OMwDowUuU56Fzw4fE', 'price_1TFMIG7OMwDowUuUcjNNGB0Q', // White Label Basic, Pro
  'price_1UEHaA7OMwDowUuUJ2OA4jic', 'price_1UEHcB7OMwDowUuUFwqE1Hk6', // HERMES Starter, Pro
  'price_1TP8rU7OMwDowUuUYLBNAVux', 'price_1TPlGE7OMwDowUuUWS0QUnLw', // SOMA Autopilot, Full Send
])
export const CREDIT_PACK_RATES: Record<string, number> = {
  price_1TFMI47OMwDowUuUhTrbe3oq: 0.10, // Starter
  price_1TFMI77OMwDowUuU0wDZWcCL: 0.10, // Popular
  price_1TFMIA7OMwDowUuUwI3SEGCR: 0.15, // Pro Pack
  price_1TFMID7OMwDowUuU2sQgbIx9: 0.15, // Max Pack
}

type Payment = Parameters<typeof creditPartnerCommission>[1] & { paidAt: Date }
type Customer = { user_id: string; stripe_subscription_id: string | null; stripe_customer_id: string | null }

/** What Stripe has as paid since then, for the things a partner earns on. */
async function paymentsSince(stripe: Pick<Stripe, 'invoices' | 'checkout'>, since: number, customers: Customer[]): Promise<Payment[]> {
  // A White Label subscription doesn't name the account, so its customer record does, as in the webhook.
  const known = (key: 'stripe_subscription_id' | 'stripe_customer_id', id: unknown) => (id ? customers.find(c => c[key] === id)?.user_id : undefined)
  const created = { gte: Math.floor(since / 1000) }
  const paid: Payment[] = []
  for await (const invoice of stripe.invoices.list({ status: 'paid', created, limit: 100, expand: ['data.subscription', 'data.charge'] })) {
    // The shape of the API version lib/stripe.ts pins, which the package's types have moved on from.
    const { subscription, charge } = invoice as unknown as { subscription: Stripe.Subscription | null; charge: Stripe.Charge | null }
    const buyerUserId = subscription?.metadata?.user_id || known('stripe_subscription_id', subscription?.id) || known('stripe_customer_id', invoice.customer)
    const earns = subscription?.items.data.some(item => COMMISSION_PRICE_IDS.has(item.price.id))
    if (!buyerUserId || !earns || !(invoice.amount_paid > 0) || charge?.amount_refunded || charge?.disputed) continue
    paid.push({
      buyerUserId, sourceId: invoice.id!, kind: 'subscription',
      amountCents: invoiceCommissionBase(invoice as unknown as Parameters<typeof invoiceCommissionBase>[0]),
      paidAt: new Date((invoice.status_transitions?.paid_at ?? invoice.created) * 1000),
    })
  }
  for await (const session of stripe.checkout.sessions.list({ status: 'complete', created, limit: 100, expand: ['data.payment_intent.latest_charge'] })) {
    const { user_id: buyerUserId, type, price_id: priceId } = session.metadata ?? {}
    const charge = (session.payment_intent as Stripe.PaymentIntent | null)?.latest_charge as Stripe.Charge | null | undefined
    if (type !== 'credit_pack' || !buyerUserId || session.payment_status !== 'paid' || charge?.amount_refunded || charge?.disputed) continue
    paid.push({
      buyerUserId, sourceId: session.id, kind: 'credit_pack', rate: CREDIT_PACK_RATES[priceId ?? ''] ?? 0.10,
      amountCents: Math.max(0, (session.amount_total ?? 0) - (session.total_details?.amount_tax ?? 0)),
      paidAt: new Date(session.created * 1000),
    })
  }
  return paid
}

const inBatches = async <T>(ids: string[], read: (batch: string[]) => Promise<T[]>): Promise<T[]> => {
  const rows: T[] = []
  for (let i = 0; i < ids.length; i += ID_BATCH) rows.push(...await read(ids.slice(i, i + ID_BATCH)))
  return rows
}

/**
 * Everyone who paid with a partner's code is that partner's referral, however they
 * typed it. Our own code box records that at checkout, but Stripe's page has a box
 * of its own, and a code can be given to a partner after people started using it.
 */
export async function recordCodeUses(db: SupabaseClient, stripe: () => Pick<Stripe, 'checkout'>, now: number = Date.now()): Promise<number> {
  const codes = await selectAll<{ code: string; affiliate_id: string; stripe_promo_id: string }>('coupons', () =>
    oldestFirst(db.from('coupons').select('id, code, affiliate_id, stripe_promo_id').not('affiliate_id', 'is', null).not('stripe_promo_id', 'is', null)))
  if (codes.length === 0) return 0
  let uses = 0
  for await (const s of stripe().checkout.sessions.list({ status: 'complete', created: { gte: Math.floor((now - LOOK_BACK_DAYS * 86_400_000) / 1000) }, limit: 100 })) {
    const buyerUserId = s.metadata?.user_id
    const used = (s.discounts ?? []).map(d => (typeof d.promotion_code === 'string' ? d.promotion_code : d.promotion_code?.id))
    // A code that was made again has a new Stripe id, so the name counts as well.
    const code = codes.find(c => used.includes(c.stripe_promo_id) || s.metadata?.coupon_code?.toUpperCase() === c.code)
    if (!buyerUserId || !code) continue
    uses++
    await recordCodeReferral(db, { buyerUserId, affiliateId: code.affiliate_id, code: code.code, at: new Date(s.created * 1000) })
  }
  return uses
}

export interface CommissionCheck {
  referrals: number
  /** Payments by those referrals that a partner should have earned on. */
  payments: number
  /** Stripe ids and cents only: Inngest keeps what a step returns, so no names or emails. */
  recordedLate: { sourceId: string; cents: number }[]
  problems: { sourceId: string; why: string }[]
}

/** Throws when anything can't be read, so a check that couldn't look never reads as a clean day. */
export async function recordMissedCommissions(
  db: SupabaseClient,
  stripe: () => Pick<Stripe, 'invoices' | 'checkout'>,
  now: number = Date.now(),
): Promise<CommissionCheck> {
  const result: CommissionCheck = { referrals: 0, payments: 0, recordedLate: [], problems: [] }

  const partners = await selectAll<{ user_id: string; joined_at: string | null; reviewed_at: string | null }>('affiliates', () =>
    oldestFirst(db.from('affiliates').select('id, user_id, joined_at, reviewed_at').eq('status', 'active')))
  // Approving, suspending and reactivating all set reviewed_at, so nothing paid during a suspension counts.
  const activeSince = new Map(partners.map(p => [p.user_id, Math.max(...[p.joined_at, p.reviewed_at].map(d => (d ? Date.parse(d) : -Infinity)))]))
  const referrals = await inBatches(partners.map(p => p.user_id), ids =>
    selectAll<{ referred_user_id: string; affiliate_user_id: string; converted_at: string }>('referral_conversions', () =>
      oldestFirst(db.from('referral_conversions').select('id, referred_user_id, affiliate_user_id, converted_at').in('affiliate_user_id', ids))))
  result.referrals = referrals.length
  // Nobody has referred anyone: nothing to ask Stripe.
  if (referrals.length === 0) return result

  const customers = await inBatches(referrals.map(r => r.referred_user_id), ids =>
    selectAll<Customer>('user_settings', () =>
      db.from('user_settings').select('user_id, stripe_subscription_id, stripe_customer_id').in('user_id', ids).order('user_id')))
  const countsFrom = new Map(referrals.map(r => [r.referred_user_id, Math.max(Date.parse(r.converted_at), activeSince.get(r.affiliate_user_id) ?? Infinity)]))
  const due = (await paymentsSince(stripe(), now - LOOK_BACK_DAYS * 86_400_000, customers))
    .filter(p => p.paidAt.getTime() >= (countsFrom.get(p.buyerUserId) ?? Infinity))
  result.payments = due.length

  const saved = new Set((await inBatches(due.map(p => ledgerRowId(p.sourceId)), ids =>
    selectAll<{ id: string }>('affiliate_conversions', () => oldestFirst(db.from('affiliate_conversions').select('id').in('id', ids))))).map(r => r.id))
  for (const payment of due) {
    if (saved.has(ledgerRowId(payment.sourceId))) continue
    const { commissionCents, problem } = await creditPartnerCommission(db, payment)
    if (problem) result.problems.push({ sourceId: payment.sourceId, why: problem })
    else if (commissionCents > 0) result.recordedLate.push({ sourceId: payment.sourceId, cents: commissionCents })
  }
  return result
}

/** The email for a payment the webhook missed, or null on a normal day. */
export function commissionCheckEmail(check: CommissionCheck, appUrl: string): { subject: string; html: string } | null {
  if (check.recordedLate.length === 0 && check.problems.length === 0) return null
  const late = check.recordedLate.map(r => `<li>${r.sourceId}: $${(r.cents / 100).toFixed(2)}, recorded now</li>`)
  const stuck = check.problems.map(p => `<li>${p.sourceId}: NOT recorded (${p.why})</li>`)
  return {
    subject: check.problems.length ? 'A partner commission could not be recorded' : 'A partner commission was missed, and is recorded now',
    html: `<p>Stripe has payments by referred customers that were missing from the partner ledger. The Stripe id is first on each line.</p><ul>${[...stuck, ...late].join('')}</ul><p>${check.problems.length ? 'The check tries again tomorrow. If the same one comes back, it needs a person. ' : 'Nothing to do. '}See <a href="${appUrl}/admin/partners">the partner page</a>.</p>`,
  }
}
