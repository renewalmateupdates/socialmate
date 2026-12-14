export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { checkAccountSlot } from '@/lib/account-limits'
import { pendingWorkspaceFor } from '@/lib/pending-workspace'
import { SLOW_REPEAT_WINDOW_MS, checkOAuthState, connectedJustNow } from '@/lib/oauth-state'
import { getSignedInUser } from '@/lib/mfa'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code  = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')
  const appUrl       = process.env.NEXT_PUBLIC_APP_URL!
  const clientId     = process.env.LINKEDIN_CLIENT_ID!
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET!

  if (error || !code) {
    return NextResponse.redirect(`${appUrl}/accounts?error=linkedin_denied`)
  }

  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (s) => s.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        ),
      },
    }
  )

  const stateCheck = checkOAuthState(cookieStore.get('linkedin_oauth_state')?.value, state)
  if (!stateCheck.ok) {
    // A second hit on this address after a connect that worked (a reload, or
    // LinkedIn's app sending the person back) finds the one-time state spent.
    // That showed an error on a working connection: all four people who saw
    // one since Oct 1 were connected (lib/oauth-state.ts). Nothing is linked here.
    const { data: { user: maybeUser } } = await getSignedInUser(supabase)
    if (maybeUser && await connectedJustNow(getSupabaseAdmin(), maybeUser.id, 'linkedin', SLOW_REPEAT_WINDOW_MS)) {
      return NextResponse.redirect(`${appUrl}/accounts?success=linkedin_connected`)
    }
    return NextResponse.redirect(`${appUrl}/accounts?error=linkedin_${stateCheck.reason}`)
  }

  // Exchange code for tokens
  const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method:  'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type:    'authorization_code',
      code,
      redirect_uri:  `${appUrl}/api/linkedin/callback`,
      client_id:     clientId,
      client_secret: clientSecret,
    }),
  })

  if (!tokenRes.ok) {
    const err = await tokenRes.json().catch(() => ({}))
    console.error('[LinkedIn OAuth] Token exchange failed:', err)
    return NextResponse.redirect(`${appUrl}/accounts?error=linkedin_token_failed`)
  }

  const { access_token, expires_in } = await tokenRes.json()
  const expires_at = expires_in
    ? new Date(Date.now() + expires_in * 1000).toISOString()
    : null

  // Fetch LinkedIn user profile via OpenID Connect userinfo endpoint
  const userRes = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: { Authorization: `Bearer ${access_token}` },
  })

  if (!userRes.ok) {
    console.error('[LinkedIn OAuth] Userinfo fetch failed:', await userRes.text())
    return NextResponse.redirect(`${appUrl}/accounts?error=linkedin_token_failed`)
  }

  const userInfo = await userRes.json()
  const platformUserId = userInfo.sub as string
  const displayName    = [userInfo.given_name, userInfo.family_name].filter(Boolean).join(' ') || 'LinkedIn User'
  const avatarUrl      = userInfo.picture || null
  const email          = userInfo.email   || null

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.redirect(`${appUrl}/login?redirect=/accounts`)
  // A connect started in a client workspace belongs to it (lib/pending-workspace.ts).
  const connectWorkspaceId = await pendingWorkspaceFor(cookieStore, supabase, user.id)

  // Upsert connected_account
  const { data: existing } = await getSupabaseAdmin()
    .from('connected_accounts')
    .select('id')
    .eq('user_id', user.id)
    .eq('platform', 'linkedin')
    .eq('platform_user_id', platformUserId)
    .maybeSingle()

  // Plan cap on connected accounts per platform. Reconnecting an account this
  // workspace already holds is a token refresh, not a new slot, so it passes.
  if (!existing) {
    const slot = await checkAccountSlot(user.id, 'linkedin', connectWorkspaceId, platformUserId)
    if (!slot.allowed) {
      return NextResponse.redirect(
        `${appUrl}/accounts?error=linkedin_plan_limit&limit=${slot.limit}&plan=${slot.plan}`
      )
    }
  }

  if (existing) {
    // updated_at is set explicitly: it is what tells a repeat hit on this
    // callback from a real failure. The error was discarded before.
    const { error: updateError } = await getSupabaseAdmin()
      .from('connected_accounts')
      .update({
        access_token,
        expires_at,
        account_name:       displayName,
        profile_image_url:  avatarUrl,
        updated_at:         new Date().toISOString(),
      })
      .eq('id', existing.id)
    if (updateError) {
      console.error('[LinkedIn OAuth] token update failed:', updateError.message)
      return NextResponse.redirect(`${appUrl}/accounts?error=linkedin_db_error`)
    }
  } else {
    const { error: dbError } = await getSupabaseAdmin()
      .from('connected_accounts')
      .insert({
        user_id:           user.id,
        workspace_id:      connectWorkspaceId,
        platform:          'linkedin',
        platform_user_id:  platformUserId,
        account_name:      displayName,
        profile_image_url: avatarUrl,
        access_token,
        refresh_token:     null, // LinkedIn doesn't issue refresh tokens on basic plan
        expires_at,
        scope:             'openid profile email w_member_social',
        metadata:          email ? { email } : null,
      })

    if (dbError) {
      console.error('[LinkedIn OAuth] DB insert error:', dbError)
      return NextResponse.redirect(`${appUrl}/accounts?error=linkedin_db_error`)
    }
  }

  cookieStore.delete('linkedin_oauth_state')
  return NextResponse.redirect(`${appUrl}/accounts?success=linkedin_connected`)
}
