export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import Stripe from 'stripe'
import { sendPartnerWelcome, tellAdminPartnerJoined } from '@/lib/emails/partner-welcome'
import { getSignedInUser } from '@/lib/mfa'
import { finishPartnerOnboarding } from '@/lib/partners'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/**
 * Where Stripe's payout form sends a partner back, in the browser they left
 * from. The partner is whoever is signed in: this used to finish onboarding for
 * the id in the link, for anyone who opened it (Dec 24, 2026). The id is still
 * in the link of forms opened before that, and is ignored.
 */
export async function GET(req: NextRequest) {
  const to = (path: string) => NextResponse.redirect(new URL(path, req.url))

  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: all => all.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } },
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return to('/login?redirect=/partners/onboarding')

  const db = getSupabaseAdmin()
  const { data: profile, error } = await db
    .from('affiliate_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) console.warn('[partners/stripe-return] profile lookup failed:', error.message)
  if (!profile) return to('/partners/onboarding')

  const done = await finishPartnerOnboarding(db, profile)
  if (!done.ok) return to('/partners')
  if (done.first) {
    await sendPartnerWelcome(user.email, done.referralCode)
    await tellAdminPartnerJoined(user.email)
  }

  if (profile.stripe_account_id) {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' as any })
      const account = await stripe.accounts.retrieve(profile.stripe_account_id)
      // Only `transfers` is asked for (see payout_setup). charges_enabled follows
      // card payments, so it would say "pending" for good.
      const ready = account.details_submitted && account.capabilities?.transfers === 'active'
      const { error: statusError } = await db
        .from('affiliate_profiles')
        .update({ stripe_account_status: ready ? 'active' : 'pending' })
        .eq('id', profile.id)
      if (statusError) console.warn('[partners/stripe-return] status save failed:', statusError.message)
    } catch (err) {
      console.error('[partners/stripe-return] Stripe lookup failed:', err instanceof Error ? err.message : err)
    }
  }

  return to('/partners/dashboard')
}
