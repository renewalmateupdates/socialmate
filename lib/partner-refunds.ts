import type Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'
import { COUNTED_COMMISSIONS } from '@/lib/affiliate-balance'
import { refreshEarned } from '@/lib/partner-commission'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

/**
 * A payment that was refunded or charged back cancels its commission.
 *
 * Until Dec 31, 2026 the partner agreement said so and nothing did it. Stripe is the
 * record of what was given back, so it is asked about each payment: once a day for
 * recent ones, and for all of a partner's when they ask for a payout and again when
 * it is approved, before any money moves.
 *
 * The row stays and its status becomes `reversed`, which the balance doesn't count
 * (lib/affiliate-balance.ts). If the commission had already been paid out the balance
 * goes below zero, and the next commissions fill it.
 *
 * A chargeback the bank settled in our favor gives the commission back. A row taken
 * away by hand for another reason is `forfeited`, which this never touches.
 */

/** Chargebacks arrive within about 120 days, and refunds soon after a payment. */
export const DAILY_LOOK_BACK_DAYS = 130
const AT_ONCE = 5

export type RefundStripe = Pick<Stripe, 'invoices' | 'checkout' | 'disputes'>

interface Row { id: string; affiliate_id: string; referred_user_id: string; commission_cents: number; status: string; stripe_session_id: string }

export interface RefundCheck {
  checked: number
  /** Stripe ids and cents only: Inngest keeps what a step returns. */
  canceled: { sourceId: string; cents: number }[]
  restored: { sourceId: string; cents: number }[]
}

async function chargeFor(stripe: RefundStripe, sourceId: string): Promise<Stripe.Charge | null> {
  if (sourceId.startsWith('cs_')) {
    const session = await stripe.checkout.sessions.retrieve(sourceId, { expand: ['payment_intent.latest_charge'] })
    return ((session.payment_intent as Stripe.PaymentIntent | null)?.latest_charge as Stripe.Charge | null | undefined) ?? null
  }
  // The shape of the API version lib/stripe.ts pins, which the package's types have moved on from.
  const invoice = await stripe.invoices.retrieve(sourceId, { expand: ['charge'] })
  return (invoice as unknown as { charge: Stripe.Charge | null }).charge ?? null
}

/** Money given back, a chargeback we won, or neither. */
async function outcome(stripe: RefundStripe, sourceId: string): Promise<'given back' | 'won' | 'kept'> {
  const charge = await chargeFor(stripe, sourceId)
  if (!charge) return 'kept'
  if (charge.amount_refunded > 0) return 'given back'
  if (!charge.disputed) return 'kept'
  const { data } = await stripe.disputes.list({ charge: charge.id, limit: 100 })
  return data.length > 0 && data.every(d => d.status === 'won' || d.status === 'warning_closed') ? 'won' : 'given back'
}

/** Throws when anything can't be read or saved: not knowing is never "nothing was refunded". */
export async function cancelRefundedCommissions(
  db: SupabaseClient,
  stripe: () => RefundStripe,
  only: { profileId: string } | { sinceDays: number },
): Promise<RefundCheck> {
  const rows = (await selectAll<Row>('affiliate_conversions', () => {
    const q = db.from('affiliate_conversions')
      .select('id, affiliate_id, referred_user_id, commission_cents, status, stripe_session_id')
      .in('status', [...COUNTED_COMMISSIONS, 'reversed'])
    return oldestFirst('profileId' in only
      ? q.eq('affiliate_id', only.profileId)
      : q.gte('converted_at', new Date(Date.now() - only.sinceDays * 86_400_000).toISOString()))
  })).filter(r => r.stripe_session_id)

  const result: RefundCheck = { checked: rows.length, canceled: [], restored: [] }
  // Nobody has earned anything: nothing to ask Stripe.
  if (rows.length === 0) return result
  const api = stripe()

  for (let i = 0; i < rows.length; i += AT_ONCE) {
    const batch = rows.slice(i, i + AT_ONCE)
    const outcomes = await Promise.all(batch.map(r => outcome(api, r.stripe_session_id)))
    for (let n = 0; n < batch.length; n++) {
      const row = batch[n]
      const status = outcomes[n] === 'given back' ? 'reversed' : row.status === 'reversed' && outcomes[n] === 'won' ? 'holding' : row.status
      if (status === row.status) continue
      // Only while it still says what was just read, so two checks at once report it once.
      const { data: changed, error } = await db.from('affiliate_conversions').update({ status }).eq('id', row.id).eq('status', row.status).select('id')
      if (error) throw new Error(`affiliate_conversions: ${error.message}`)
      if (!changed?.length) continue
      ;(status === 'reversed' ? result.canceled : result.restored).push({ sourceId: row.stripe_session_id, cents: row.commission_cents })
      await refreshEarned(db, { profileId: row.affiliate_id, buyerUserId: row.referred_user_id })
    }
  }
  return result
}
