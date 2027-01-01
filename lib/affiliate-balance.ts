import { createHash } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'
import { MIN_PAYOUT_CENTS, PAYOUT_HOLD_DAYS } from '@/lib/partner-payouts'
import { partnerRate } from '@/lib/partner-rate'
import { PAYING_STATUSES } from '@/lib/referral-stats'

/**
 * What a partner has earned, what is still held, and what they can cash out.
 *
 * Worked out every time from the two tables that record it, and kept nowhere else:
 *
 *   affiliate_conversions  one row for each payment a partner earned on
 *   affiliate_payouts      one row for each payout asked for
 *
 * So saving a commission is one write, and asking for a payout is one write. A
 * balance in a column of its own needs a second write after each, and a failure
 * between the two leaves the two numbers disagreeing for good. It was kept that
 * way until Dec 24, 2026 (`affiliates.unpaid_earnings`, `total_earnings`, and the
 * cents columns on `affiliate_profiles`). Nothing reads or writes those now.
 */

export { MIN_PAYOUT_CENTS, PAYOUT_HOLD_DAYS }

/** A commission that was reversed (its payment was given back, lib/partner-refunds.ts) or forfeited is neither owed nor earned. */
export const COUNTED_COMMISSIONS = ['pending', 'holding', 'available', 'paid']
export const OPEN_PAYOUTS = ['requested', 'approved', 'processing']

/**
 * A row id worked out from what the row is for. The id is the table's primary key,
 * so Postgres itself refuses a second row for the same thing, even when two
 * requests arrive at the same moment.
 */
export function rowIdFor(what: string): string {
  const h = createHash('sha256').update(what).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

export interface PartnerMoney {
  earnedCents: number
  thisYearCents: number
  heldCents: number
  requestedCents: number
  /** Approved, and the money has not been sent yet. */
  approvedCents: number
  /** Sent. */
  paidOutCents: number
  /** Past the hold, less every payout asked for or made. Below zero when more was asked for than earned. */
  balanceCents: number
  availableCents: number
}

/**
 * The money of these partners (portal profile ids), or of every partner. Throws
 * when a read fails: not knowing must never look like $0.
 */
export async function partnerMoney(db: SupabaseClient, profileIds?: string[]): Promise<(profileId: string | null) => PartnerMoney> {
  const [commissions, payouts] = await Promise.all([
    selectAll<{ affiliate_id: string; commission_cents: number; converted_at: string }>('affiliate_conversions', () => {
      const q = db.from('affiliate_conversions').select('id, affiliate_id, commission_cents, converted_at').in('status', COUNTED_COMMISSIONS)
      return oldestFirst(profileIds ? q.in('affiliate_id', profileIds) : q)
    }),
    selectAll<{ affiliate_id: string; amount_cents: number; status: string }>('affiliate_payouts', () => {
      const q = db.from('affiliate_payouts').select('id, affiliate_id, amount_cents, status').in('status', [...OPEN_PAYOUTS, 'paid'])
      return oldestFirst(profileIds ? q.in('affiliate_id', profileIds) : q)
    }),
  ])

  const holdStart = Date.now() - PAYOUT_HOLD_DAYS * 86_400_000
  const yearStart = Date.UTC(new Date().getUTCFullYear(), 0, 1)
  return profileId => {
    const m = { earnedCents: 0, thisYearCents: 0, heldCents: 0, requestedCents: 0, approvedCents: 0, paidOutCents: 0 }
    for (const c of commissions) {
      if (c.affiliate_id !== profileId) continue
      const at = Date.parse(c.converted_at)
      m.earnedCents += c.commission_cents
      if (at >= yearStart) m.thisYearCents += c.commission_cents
      // Held unless it is surely past the hold, so a date that can't be read stays held.
      if (!(at < holdStart)) m.heldCents += c.commission_cents
    }
    for (const p of payouts) {
      if (p.affiliate_id !== profileId) continue
      const cents = Math.max(0, p.amount_cents)
      if (p.status === 'requested') m.requestedCents += cents
      else if (p.status === 'paid') m.paidOutCents += cents
      else m.approvedCents += cents
    }
    const balanceCents = m.earnedCents - m.heldCents - m.requestedCents - m.approvedCents - m.paidOutCents
    return { ...m, balanceCents, availableCents: Math.max(0, balanceCents) }
  }
}

/** How many people each of these accounts referred who pay now. Throws when the read fails. */
export async function payingReferrals(db: SupabaseClient, userIds: string[]): Promise<(userId: string | null) => number> {
  const rows = userIds.length ? await selectAll<{ affiliate_user_id: string }>('referral_conversions', () =>
    oldestFirst(db.from('referral_conversions').select('id, affiliate_user_id').in('affiliate_user_id', userIds).in('status', PAYING_STATUSES))) : []
  return userId => rows.filter(r => r.affiliate_user_id === userId).length
}

/** Every figure the partner screens show. Throws when a read fails, like the two it is made of. */
export async function partnerFigures(db: SupabaseClient, partners: { id: string | null; user_id: string | null }[]) {
  const users = Array.from(new Set(partners.map(p => p.user_id).filter(Boolean))) as string[]
  const [money, paying, rates] = await Promise.all([
    partnerMoney(db, partners.map(p => p.id).filter(Boolean) as string[]),
    payingReferrals(db, users),
    users.length ? selectAll<{ user_id: string; commission_rate: number | null }>('affiliates', () =>
      oldestFirst(db.from('affiliates').select('id, user_id, commission_rate').in('user_id', users))) : [],
  ])
  const storedRate = new Map(rates.map(r => [r.user_id, r.commission_rate]))
  return ({ id, user_id }: { id: string | null; user_id: string | null }) => {
    const m = money(id)
    const active_referral_count = paying(user_id)
    return {
      active_referral_count,
      commission_rate:         partnerRate(active_referral_count, storedRate.get(user_id ?? '')),
      total_earnings_cents:    m.earnedCents,
      lifetime_earnings_cents: m.earnedCents,
      yearly_earnings_cents:   m.thisYearCents,
      held_cents:              m.heldCents,
      available_balance_cents: m.availableCents,
      on_the_way_cents:        m.requestedCents + m.approvedCents,
      paid_out_cents:          m.paidOutCents,
    }
  }
}
