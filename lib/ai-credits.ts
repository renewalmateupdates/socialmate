import type { SupabaseClient } from '@supabase/supabase-js'
import { recordUsage } from './usage'

// Atomic three-pool AI credit deduction. Replaces the read-modify-write that was
// copy-pasted across every AI route (which could double-spend under concurrent
// requests). Backed by the deduct_ai_credits / refund_ai_credits Postgres RPCs
// (see supabase/migrations/20260726000002_atomic_ai_credits.sql), which do the
// check-and-deduct inside a single row-locked transaction.
//
// Deploy order: the SQL migration MUST be applied before this code ships, or the
// rpc call 404s and every AI tool breaks.

export type CreditSplit = {
  monthly: number
  earned: number
  paid: number
  /** What they were spent on, so giving them back can say so. */
  tool?: string
}

export type DeductResult =
  | ({ ok: true; newTotal: number; newMonthly: number; newEarned: number; newPaid: number } & CreditSplit)
  | { ok: false; reason: 'insufficient' | 'no_settings' | 'error'; total: number }

export async function deductAiCredits(
  supabase: SupabaseClient,
  userId: string,
  cost: number,
  // Which tool spent the credits. Every AI route funnels through this function,
  // so it is the one place that can answer "which tools do people actually use"
  // without instrumenting seven routes separately and forgetting the eighth.
  tool?: string
): Promise<DeductResult> {
  const { data, error } = await supabase.rpc('deduct_ai_credits', {
    p_user_id: userId,
    p_cost: cost,
  })
  if (error || !data) return { ok: false, reason: 'error', total: 0 }
  if (!data.ok) {
    return { ok: false, reason: (data.reason ?? 'error') as 'insufficient' | 'no_settings', total: data.total ?? 0 }
  }

  // Fire and forget — see lib/usage.ts. The credits are already spent by the
  // time we get here, so analytics must not be able to fail the call.
  if (tool) {
    recordUsage(supabase, userId, 'ai_credit', {
      tool,
      cost,
      monthly: data.monthly_deduct ?? 0,
      earned:  data.earned_deduct ?? 0,
      paid:    data.paid_deduct ?? 0,
    })
  }

  return {
    ok: true,
    tool,
    monthly: data.monthly_deduct ?? 0,
    earned: data.earned_deduct ?? 0,
    paid: data.paid_deduct ?? 0,
    newMonthly: data.new_monthly ?? 0,
    newEarned: data.new_earned ?? 0,
    newPaid: data.new_paid ?? 0,
    newTotal: data.new_total ?? 0,
  }
}

/** usage_events type: credits given back after a failure. */
export const AI_REFUND_EVENT = 'ai_refund'

// Restore a previously deducted split (call when the AI call fails afterward).
// Awaited to the end, record included: the answer goes out right after this, and
// the function can be frozen before a write nobody waited for.
export async function refundAiCredits(
  supabase: SupabaseClient,
  userId: string,
  split: CreditSplit
): Promise<void> {
  const { error } = await supabase.rpc('refund_ai_credits', {
    p_user_id: userId,
    p_monthly: split.monthly,
    p_earned: split.earned,
    p_paid: split.paid,
  })
  const { monthly, earned, paid } = split
  const tool = split.tool ?? 'unknown'
  if (error) {
    // The person was told their credits came back, so this one needs a human.
    console.error(`[credits] ${monthly + earned + paid} for ${tool} not given back to ${userId}: ${error.message}`)
    return
  }
  const { error: recordError } = await supabase.from('usage_events').insert({
    user_id: userId, event_type: AI_REFUND_EVENT, metadata: { tool, cost: monthly + earned + paid, monthly, earned, paid },
  })
  if (recordError) console.warn('[credits] refund not recorded:', recordError.message)
}
