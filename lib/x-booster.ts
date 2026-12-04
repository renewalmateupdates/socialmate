/**
 * X Booster posts: user_settings.twitter_booster_balance, bought in packs and
 * added by the Stripe webhook. Server only (service-role client).
 */
import type { SupabaseClient } from '@supabase/supabase-js'

/** The account's booster posts, or null when the lookup failed. */
export async function boosterBalanceOf(db: SupabaseClient, userId: string): Promise<number | null> {
  const { data, error } = await db
    .from('user_settings')
    .select('twitter_booster_balance')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) {
    console.warn('[x-booster] balance lookup failed:', error.message)
    return null
  }
  return Math.max(0, data?.twitter_booster_balance ?? 0)
}

/** Moves the balance by one, only if nobody else moved it first. */
async function step(db: SupabaseClient, userId: string, from: number, by: 1 | -1): Promise<boolean> {
  const { data, error } = await db
    .from('user_settings')
    .update({ twitter_booster_balance: from + by })
    .eq('user_id', userId)
    .eq('twitter_booster_balance', from)
    .select('user_id')
  if (error) {
    console.warn('[x-booster] balance update failed:', error.message)
    return false
  }
  return (data?.length ?? 0) > 0
}

/** Spends one booster post. Posts run side by side, so a lost race is tried again. */
export async function takeBoosterPost(db: SupabaseClient, userId: string): Promise<boolean> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const balance = await boosterBalanceOf(db, userId)
    if (!balance) return false
    if (await step(db, userId, balance, -1)) return true
  }
  return false
}

/** Returns a booster post that X never published. */
export async function giveBoosterPostBack(db: SupabaseClient, userId: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const balance = await boosterBalanceOf(db, userId)
    if (balance !== null && await step(db, userId, balance, 1)) return
  }
  console.warn('[x-booster] could not give a booster post back to', userId)
}
