export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { cookies } from 'next/headers'
import { getSignedInUser } from '@/lib/mfa'
import { whatTheyHave } from '@/lib/one-plan'
import { STRIPE_PLAN_PRICE_IDS } from '@/lib/site-facts'


export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: settings, error } = await getSupabaseAdmin()
    .from('user_settings')
    .select('stripe_customer_id, stripe_subscription_id')
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) console.warn('[Billing] customer id not read, asking Stripe by email:', error.message)

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
  try {
    // Someone who bought only an add-on has no id of ours, so ask Stripe who they are.
    const customer = settings?.stripe_customer_id
      ?? (await whatTheyHave(stripe, { userId: user.id, email: user.email, subscriptionId: settings?.stripe_subscription_id }, STRIPE_PLAN_PRICE_IDS.proMonthly)).customer
    if (!customer) {
      return NextResponse.json({ error: 'Nothing is being charged to this account, so there is no billing to manage.' }, { status: 404 })
    }
    const session = await stripe.billingPortal.sessions.create({ customer, return_url: `${appUrl}/settings?tab=Plan` })
    return NextResponse.json({ url: session.url })
  } catch (err) {
    console.error('[Billing] could not open the billing page:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "Stripe didn't open your billing page. Please try again in a minute." }, { status: 502 })
  }
}