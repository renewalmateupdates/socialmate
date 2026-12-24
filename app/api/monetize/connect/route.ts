import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import Stripe from 'stripe'
import { resolveWorkspacePlan } from '@/lib/plan'
import { getSignedInUser } from '@/lib/mfa'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { ownsWorkspace } from '@/lib/team-workspaces'

async function makeClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: (a) => a.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } }
  )
}

export async function GET(req: NextRequest) {
  const supabase = await makeClient()
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const workspaceId = req.nextUrl.searchParams.get('workspace_id')
  if (!workspaceId) return NextResponse.json({ error: 'workspace_id required' }, { status: 400 })
  if (!(await ownsWorkspace(getSupabaseAdmin(), user, workspaceId))) return NextResponse.json({ error: 'Only the owner of this workspace can do this.' }, { status: 403 })

  // Pro+ gate — resolved through the target workspace (resolveWorkspacePlan
  // falls back to its owner's plan), not the caller's own personal workspace,
  // which is a different workspace whenever workspaceId isn't the caller's
  // own. Same bare-select bug class as PR #579.
  const plan = await resolveWorkspacePlan(supabase, user.id, workspaceId)
  if (plan === 'free') return NextResponse.json({ error: 'Pro plan required' }, { status: 403 })

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2026-02-25.clover' })

  // Get or create Stripe Connect Express account
  const { data: settings } = await supabase
    .from('creator_monetization')
    .select('stripe_account_id')
    .eq('workspace_id', workspaceId)
    .single()

  let accountId = settings?.stripe_account_id

  if (!accountId) {
    // Created with no capabilities, an Express account can never take a destination
    // charge: Stripe rejects the checkout with "missing the required capabilities:
    // transfers" (reproduced in test mode). Only `transfers` is requested, which is
    // all destination charges need and asks 5 onboarding questions instead of the 13
    // that card_payments adds. Payouts are weekly because Connect bills 0.25% + 25
    // cents per payout, which daily payouts multiply on tiny tips.
    const account = await stripe.accounts.create({
      type: 'express',
      capabilities: { transfers: { requested: true } },
      settings: { payouts: { schedule: { interval: 'weekly', weekly_anchor: 'monday' } } },
    })
    accountId = account.id

    await supabase
      .from('creator_monetization')
      .upsert({
        workspace_id: workspaceId,
        user_id: user.id,
        stripe_account_id: accountId,
      }, { onConflict: 'workspace_id' })
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
  const accountLink = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${origin}/monetize/hub?connect=refresh`,
    return_url:  `${origin}/api/monetize/connect/callback?workspace_id=${workspaceId}`,
    type: 'account_onboarding',
  })

  return NextResponse.redirect(accountLink.url)
}
