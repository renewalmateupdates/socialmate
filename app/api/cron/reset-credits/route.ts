export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { normalizePlan } from '@/lib/plan'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

const PLAN_CREDITS: Record<string, number> = {
  free:   50,
  pro:    500,
  agency: 2000,
}

const PLAN_BANK: Record<string, number> = {
  free:   75,
  pro:    750,
  agency: 3000,
}

export async function GET(req: NextRequest) {
  // Verify this is called by Vercel cron
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

  // The users whose credits are due, longest-waiting first. One request
  // returns 1,000 rows at most; anyone past that is still due tomorrow, and
  // the order means nobody waits twice (the queue drains a day later rather
  // than this run outgrowing its time limit).
  const { data: users, error } = await getSupabaseAdmin()
    .from('user_settings')
    .select('user_id, plan, ai_credits_remaining, monthly_credits_remaining, permanent_credits, ai_credits_reset_at')
    .or(`ai_credits_reset_at.is.null,ai_credits_reset_at.lt.${thirtyDaysAgo}`)
    .order('ai_credits_reset_at', { ascending: true, nullsFirst: true })
    .order('id', { ascending: true })
    .limit(1000)

  if (error) {
    console.error('Credit reset fetch error:', error)
    return NextResponse.json({ error: 'DB error' }, { status: 500 })
  }

  let resetCount = 0

  for (const user of users || []) {
    // Normalise first: 'pro_annual' is not a key in these tables.
    const plan        = normalizePlan(user.plan)
    const monthly     = PLAN_CREDITS[plan] ?? 50
    const bankCap     = PLAN_BANK[plan]    ?? 75
    const current     = user.ai_credits_remaining ?? 0

    // Legacy system: Add monthly credits but cap at bank capacity
    const newLegacyCredits = Math.min(current + monthly, bankCap)

    // Two-bucket system: reset monthly to plan limit, do NOT touch permanent_credits
    const updatePayload: Record<string, any> = {
      ai_credits_remaining: newLegacyCredits,
      ai_credits_reset_at:  new Date().toISOString(),
    }

    // Only update new columns if they exist (non-null means migration has run)
    if (user.monthly_credits_remaining !== null && user.monthly_credits_remaining !== undefined) {
      updatePayload.monthly_credits_remaining = monthly
      updatePayload.monthly_credits_reset_at  = new Date().toISOString()
      // permanent_credits intentionally NOT touched
    }

    await getSupabaseAdmin()
      .from('user_settings')
      .update(updatePayload)
      .eq('user_id', user.user_id)

    resetCount++
  }

  console.log(`Credit reset complete: ${resetCount} users updated`)
  return NextResponse.json({ success: true, resetCount })
}