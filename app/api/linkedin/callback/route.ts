export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { checkAccountSlot } from '@/lib/account-limits'
import { connectHome, connectorFor, heldElsewhere, tellOwnerConnected } from '@/lib/client-connect'
import { checkReconnect, markConnected, refusalQuery } from '@/lib/platform-jail'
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

  const cookieStore = await cookies()
  // Accounts, or the client's own page when they started this there (lib/client-connect.ts).
  const home = connectHome(cookieStore, state)
  if (error || !code) {
    return NextResponse.redirect(`${appUrl}${home}?error=linkedin_denied`)
  }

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
    if (maybeUser && home === '/accounts' && await connectedJustNow(getSupabaseAdmin(), maybeUser.id, 'linkedin', SLOW_REPEAT_WINDOW_MS)) {
      return NextResponse.redirect(`${appUrl}/accounts?success=linkedin_connected`)
    }
    return NextResponse.redirect(`${appUrl}${home}?error=linkedin_${stateCheck.reason}`)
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
    return NextResponse.redirect(`${appUrl}${home}?error=linkedin_token_failed`)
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
    return NextResponse.redirect(`${appUrl}${home}?error=linkedin_token_failed`)
  }

  const userInfo = await userRes.json()
  const platformUserId = userInfo.sub as string
  const displayName    = [userInfo.given_name, userInfo.family_name].filter(Boolean).join(' ') || 'LinkedIn User'
  const avatarUrl      = userInfo.picture || null
  const email          = userInfo.email   || null

  const who = await connectorFor(cookieStore, supabase, state)
  if (!who) return NextResponse.redirect(home === '/accounts' ? `${appUrl}/login?redirect=/accounts` : `${appUrl}${home}`)
  const connectWorkspaceId = who.workspaceId

  // One SocialMate account per LinkedIn account (lib/platform-jail.ts). Only the
  // callback nothing called asked this until Jan 1, 2027.
  const verdict = await checkReconnect('linkedin', platformUserId, who.userId)
  if (!verdict.allowed) {
    cookieStore.delete('linkedin_oauth_state')
    return NextResponse.redirect(`${appUrl}${home}?${refusalQuery('linkedin', verdict)}`)
  }

  // Upsert connected_account
  const { data: existing } = await getSupabaseAdmin()
    .from('connected_accounts')
    .select('id, workspace_id')
    .eq('user_id', who.userId)
    .eq('platform', 'linkedin')
    .eq('platform_user_id', platformUserId)
    .maybeSingle()

  // Plan cap on connected accounts per platform. Reconnecting an account this
  // workspace already holds is a token refresh, not a new slot, so it passes.
  if (!existing) {
    const slot = await checkAccountSlot(who.userId, 'linkedin', connectWorkspaceId, platformUserId)
    if (!slot.allowed) {
      return NextResponse.redirect(
        `${appUrl}${home}?error=linkedin_plan_limit&limit=${slot.limit}&plan=${slot.plan}`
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
      return NextResponse.redirect(`${appUrl}${home}?error=linkedin_db_error`)
    }
  } else {
    const { error: dbError } = await getSupabaseAdmin()
      .from('connected_accounts')
      .insert({
        user_id:           who.userId,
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
      return NextResponse.redirect(`${appUrl}${home}?error=linkedin_db_error`)
    }
  }

  await markConnected('linkedin', platformUserId, who.userId)

  cookieStore.delete('linkedin_oauth_state')
  if (heldElsewhere(who, existing)) return NextResponse.redirect(`${appUrl}${home}?error=linkedin_elsewhere`)
  await tellOwnerConnected(who, 'linkedin', displayName)
  return NextResponse.redirect(`${appUrl}${home}?success=linkedin_connected`)
}
