import type { SupabaseClient } from '@supabase/supabase-js'
import { COUNTED_COMMISSIONS, payingReferrals, rowIdFor } from '@/lib/affiliate-balance'
import { BASE_RATE, partnerRate } from '@/lib/partner-rate'
import { PAYING_STATUSES } from '@/lib/referral-stats'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

// Partner commission and referral attribution, called from the Stripe webhook
// and the checkout route.
//
// One rule: a partner earns 30% (40% at 100+ active referrals) of every
// subscription payment a referred customer makes, excluding sales tax, and
// 10% or 15% of their credit-pack purchases. "Referred" means a
// referral_conversions row, created by the partner's link at signup
// (app/auth/callback/route.ts) or by the partner's code at checkout
// (recordCodeReferral below), so a code and a link earn the same way.
//
// What it replaced paid a flat $8 or $29 x 30% on every
// customer.subscription.updated event: annual plans (mapped to 'pro'/'agency')
// earned $2.40 a year, white label and the add-ons earned nothing, any
// subscription change paid out again, and a partner code paid only on the
// first payment.

const HOLD_DAYS = 60

// The 30% / 40% rule, including "40% forever", lives in lib/partner-rate.ts.
export { partnerRate }

// Sales tax collected through automatic_tax is not revenue, so it's excluded.
// Handles both invoice shapes: `tax` (API 2024-06-20, what lib/stripe.ts pins)
// and `total_taxes` (newer versions, if the webhook endpoint runs one).
export function invoiceCommissionBase(invoice: {
  amount_paid?: number | null
  tax?: number | null
  total_taxes?: { amount?: number | null }[] | null
}): number {
  const paid = invoice.amount_paid ?? 0
  const tax  = typeof invoice.tax === 'number'
    ? invoice.tax
    : (invoice.total_taxes ?? []).reduce((s, t) => s + (t.amount ?? 0), 0)
  return Math.max(0, paid - tax)
}

function payingStatus(lockExpiresAt: string | null | undefined): 'eligible' | 'locked' {
  return lockExpiresAt && new Date(lockExpiresAt) <= new Date() ? 'eligible' : 'locked'
}

/** The ledger row for a Stripe payment always has this id, so one payment can only ever have one row. */
export const ledgerRowId = (sourceId: string) => rowIdFor(`partner commission ${sourceId}`)

export interface CommissionResult {
  // The referred customer just made their first subscription payment
  // (not paying before this one): referral credits key off this.
  becamePaying: boolean
  commissionCents: number
  /** Why nothing was recorded though it may be owed. The daily check tries again (lib/partner-commission-check.ts). */
  problem?: string
}

/**
 * Credit a partner for one payment. `sourceId` is the Stripe invoice id
 * (subscriptions) or Checkout Session id (credit packs). `partnerUserId`
 * overrides the referral lookup (a legacy partner promo code on a credit pack
 * names its partner directly), and `paidAt` starts the hold when a payment is
 * recorded late.
 *
 * The ledger row is the whole recording: the balance is worked out from the
 * ledger (lib/affiliate-balance.ts), so nothing has to be added up afterwards.
 * Everything else here can run again for the same payment without changing the
 * result, which is what makes a delivery that stopped halfway safe to repeat.
 */
export async function creditPartnerCommission(
  db: SupabaseClient,
  params: {
    buyerUserId: string
    amountCents: number
    sourceId: string
    kind: 'subscription' | 'credit_pack'
    rate?: number
    partnerUserId?: string | null
    paidAt?: Date
  },
): Promise<CommissionResult> {
  let becamePaying = false
  const nothing = (): CommissionResult => ({ becamePaying, commissionCents: 0 })
  const failed = (what: string, why: string): CommissionResult => {
    console.error(`[commission] NOT RECORDED, ${what}: ${why} (${params.sourceId})`)
    return { ...nothing(), problem: `${what}: ${why}` }
  }
  const id = ledgerRowId(params.sourceId)

  const [{ data: before, error: beforeErr }, { data: referral, error: refErr }] = await Promise.all([
    db.from('affiliate_conversions').select('id, event_type').eq('referred_user_id', params.buyerUserId),
    db.from('referral_conversions')
      .select('id, affiliate_user_id, status, lock_expires_at')
      .eq('referred_user_id', params.buyerUserId)
      .maybeSingle(),
  ])
  if (beforeErr) return failed('ledger read', beforeErr.message)
  if (refErr) return failed('referral read', refErr.message)
  const known = (before ?? []).some(row => row.id === id)

  // Referral status tracks whether the referred customer pays, for every
  // referrer: partners and ordinary users alike (the latter earn referral
  // credits, not commission). Only subscriptions make someone "paying", and a
  // payment already in the ledger says nothing new: they may have left since.
  if (referral && params.kind === 'subscription' && !known) {
    const status = payingStatus(referral.lock_expires_at)
    if (status !== referral.status) {
      // Only while it still says what was just read, so that of two deliveries
      // at once exactly one makes the change and counts the new customer.
      const change = db.from('referral_conversions').update({ status }).eq('id', referral.id)
      const { data: changed, error } = await (referral.status === null ? change.is('status', null) : change.eq('status', referral.status)).select('id')
      if (error) console.warn('[commission] referral status update failed:', error.message)
      becamePaying = !PAYING_STATUSES.includes(referral.status ?? '') && Boolean(changed?.length)
    }
  }

  const partnerUserId = params.partnerUserId ?? referral?.affiliate_user_id
  if (!partnerUserId || partnerUserId === params.buyerUserId) return nothing()

  const [{ data: affiliate, error: affErr }, { data: profile, error: profErr }] = await Promise.all([
    db.from('affiliates').select('status, commission_rate').eq('user_id', partnerUserId).maybeSingle(),
    // The ledger is keyed by the partner's portal profile, as payouts and codes are.
    db.from('affiliate_profiles').select('id').eq('user_id', partnerUserId).maybeSingle(),
  ])
  if (affErr) return failed('partner read', affErr.message)
  if (affiliate?.status !== 'active') return nothing()
  if (!profile) return failed('partner profile read', profErr?.message ?? 'they have no portal profile')

  let commissionCents = 0
  if (!known) {
    let paying: number
    try {
      paying = (await payingReferrals(db, [partnerUserId]))(partnerUserId)
    } catch (err) {
      return failed('referral count', err instanceof Error ? err.message : String(err))
    }
    // Asked of the ledger too, because a delivery that stopped halfway has already
    // marked them as paying. The payment that brings the 100th referral still earns
    // 30%, and the next one earns 40%.
    const first = becamePaying || !(before ?? []).some(row => row.event_type !== 'credit_pack')
    const rate = params.rate ?? partnerRate(paying - (first ? 1 : 0), affiliate.commission_rate)
    commissionCents = Math.floor(Math.max(0, params.amountCents) * rate)
    if (commissionCents <= 0) return nothing()

    const { error: insErr } = await db.from('affiliate_conversions').insert({
      id,
      affiliate_id:      profile.id,
      referred_user_id:  params.buyerUserId,
      event_type:        params.kind === 'credit_pack' ? 'credit_pack' : first ? 'subscription' : 'renewal',
      amount_cents:      params.amountCents,
      commission_cents:  commissionCents,
      commission_rate:   rate,
      status:            'holding',
      converted_at:      (params.paidAt ?? new Date()).toISOString(),
      conversion_type:   params.kind === 'subscription' ? 'subscription_payment' : 'credit_pack',
      stripe_session_id: params.sourceId,
    })
    // 23505: another delivery of this same payment got here first, and its row counts.
    if (insErr && insErr.code !== '23505') return failed('ledger write', insErr.message)
    if (insErr) commissionCents = 0
  }

  await refreshCopies(db, { partnerUserId, profileId: profile.id, buyerUserId: params.buyerUserId, referralId: referral && referral.affiliate_user_id === partnerUserId ? referral.id : null })
  return { becamePaying, commissionCents }
}

/**
 * The two numbers other screens keep a copy of, counted again from the rows. No
 * money depends on them, so a failure is only logged: the next payment, or the
 * same one delivered again, puts them right.
 */
async function refreshCopies(db: SupabaseClient, who: { partnerUserId: string; profileId: string; buyerUserId: string; referralId: string | null }): Promise<void> {
  try {
    const paying = (await payingReferrals(db, [who.partnerUserId]))(who.partnerUserId)
    const rate = partnerRate(paying)
    const { error } = await db.from('affiliates')
      // 40% is written once and never lowered here ("40% forever", lib/partner-rate.ts).
      .update({ active_referral_count: paying, ...(rate > BASE_RATE ? { commission_rate: rate } : {}) })
      .eq('user_id', who.partnerUserId)
    if (error) throw new Error(`affiliates: ${error.message}`)

    if (who.referralId) await refreshEarned(db, who)
  } catch (err) {
    console.warn('[commission] recorded, but a copy on another table is behind:', err instanceof Error ? err.message : err)
  }
}

/** What a partner earned from one customer, as the referral screens show it. No money depends on it, so a failure is only logged. */
export async function refreshEarned(db: SupabaseClient, who: { profileId: string; buyerUserId: string }): Promise<void> {
  try {
    const rows = await selectAll<{ commission_cents: number }>('affiliate_conversions', () =>
      oldestFirst(db.from('affiliate_conversions').select('id, commission_cents')
        .eq('affiliate_id', who.profileId).eq('referred_user_id', who.buyerUserId).in('status', COUNTED_COMMISSIONS)))
    const { error } = await db.from('referral_conversions')
      .update({ total_earned: rows.reduce((sum, r) => sum + r.commission_cents, 0) / 100 })
      .eq('referred_user_id', who.buyerUserId)
    if (error) throw new Error(`referral_conversions: ${error.message}`)
  } catch (err) {
    console.warn('[commission] the total earned from a referral is behind:', err instanceof Error ? err.message : err)
  }
}

// A partner's code at checkout makes the buyer that partner's referral, so the
// code earns on every payment exactly like the link. An existing referral is
// taken over only if it has never earned anything: the code is the newest and
// most explicit signal, but a customer already paying under one partner is
// never moved to another. A partner can't refer themselves.
export async function recordCodeReferral(
  db: SupabaseClient,
  params: { buyerUserId: string; affiliateId: string; code: string; at?: Date },
): Promise<void> {
  const { data: affiliate, error: affErr } = await db
    .from('affiliates')
    .select('user_id, status')
    .eq('id', params.affiliateId)
    .maybeSingle()
  if (affErr) console.warn('[code referral] partner lookup failed:', affErr.message)
  if (!affiliate?.user_id || affiliate.status !== 'active') return
  if (affiliate.user_id === params.buyerUserId) return

  const { data: existing, error: exErr } = await db
    .from('referral_conversions')
    .select('id, affiliate_user_id')
    .eq('referred_user_id', params.buyerUserId)
    .maybeSingle()
  if (exErr) {
    console.warn('[code referral] lookup failed:', exErr.message)
    return
  }

  // When they used it: later than that only if it was read from Stripe afterwards.
  const usedAt = params.at ?? new Date()
  const lockExpiresAt = new Date(usedAt.getTime() + HOLD_DAYS * 24 * 60 * 60 * 1000).toISOString()

  if (!existing) {
    const { error } = await db.from('referral_conversions').insert({
      affiliate_user_id: affiliate.user_id,
      referred_user_id:  params.buyerUserId,
      referral_code:     params.code,
      status:            'pending',
      converted_at:      usedAt.toISOString(),
      lock_expires_at:   lockExpiresAt,
    })
    if (error) console.warn('[code referral] insert failed:', error.message)
    return
  }

  if (existing.affiliate_user_id === affiliate.user_id) return
  const { data: earned, error: earnedErr } = await db
    .from('affiliate_conversions')
    .select('id')
    .eq('referred_user_id', params.buyerUserId)
    .limit(1)
  if (earnedErr) console.warn('[code referral] ledger read failed:', earnedErr.message)
  if (earnedErr || earned?.length) return

  const { error } = await db.from('referral_conversions').update({
    affiliate_user_id: affiliate.user_id,
    referral_code:     params.code,
    // This partner's from today: nothing paid before now is theirs.
    converted_at:      usedAt.toISOString(),
    lock_expires_at:   lockExpiresAt,
  }).eq('id', existing.id)
  if (error) console.warn('[code referral] reassign failed:', error.message)
}
