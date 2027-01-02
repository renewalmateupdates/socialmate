export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { checkReconnect, markConnected } from '@/lib/platform-jail'
import { checkAccountSlot } from '@/lib/account-limits'
import { connectHome, connectorFor, heldElsewhere, tellOwnerConnected } from '@/lib/client-connect'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { SLOW_REPEAT_WINDOW_MS, checkOAuthState, connectedJustNow } from '@/lib/oauth-state'
import { getSignedInUser } from '@/lib/mfa'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code  = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')
  const appUrl = process.env.NEXT_PUBLIC_APP_URL!

  const cookieStore = await cookies()
  // Accounts, or the client's own page when they started this there (lib/client-connect.ts).
  const home = connectHome(cookieStore, state)
  if (error || !code) {
    return NextResponse.redirect(`${appUrl}${home}?error=twitter_denied`)
  }

  const codeVerifier   = cookieStore.get('twitter_code_verifier')?.value
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )

  // Both one-time cookies are cleared after a connect that worked, so a second
  // hit on this address (a reload) fails here. When the person's X row was just
  // written, that is the repeat, not a failure (lib/oauth-state.ts).
  const stateCheck = checkOAuthState(cookieStore.get('twitter_oauth_state')?.value, state)
  if (!stateCheck.ok || !codeVerifier) {
    const { data: { user: maybeUser } } = await getSignedInUser(supabase)
    if (maybeUser && home === '/accounts' && await connectedJustNow(getSupabaseAdmin(), maybeUser.id, 'twitter', SLOW_REPEAT_WINDOW_MS)) {
      return NextResponse.redirect(`${appUrl}/accounts?success=twitter_connected`)
    }
    return NextResponse.redirect(`${appUrl}${home}?error=twitter_${stateCheck.ok ? 'state_missing' : stateCheck.reason}`)
  }

  // Exchange code for tokens
  const tokenRes = await fetch('https://api.twitter.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      // Basic auth with client_id:client_secret (required for confidential clients)
      Authorization: `Basic ${Buffer.from(
        `${process.env.TWITTER_CLIENT_ID}:${process.env.TWITTER_CLIENT_SECRET}`
      ).toString('base64')}`,
    },
    body: new URLSearchParams({
      grant_type:    'authorization_code',
      code,
      redirect_uri:  `${appUrl}/api/accounts/twitter/callback`,
      code_verifier: codeVerifier,
    }),
  })

  if (!tokenRes.ok) {
    const err = await tokenRes.json().catch(() => ({}))
    console.error('[Twitter OAuth] Token exchange failed:', err)
    return NextResponse.redirect(`${appUrl}${home}?error=twitter_token_failed`)
  }

  const { access_token, refresh_token, expires_in, scope } = await tokenRes.json()
  const expires_at = expires_in
    ? new Date(Date.now() + expires_in * 1000).toISOString()
    : null

  // Fetch Twitter user info
  const userRes = await fetch('https://api.twitter.com/2/users/me?user.fields=name,username,profile_image_url', {
    headers: { Authorization: `Bearer ${access_token}` },
  })

  if (!userRes.ok) {
    console.error('[Twitter OAuth] User fetch failed:', await userRes.text())
    return NextResponse.redirect(`${appUrl}${home}?error=twitter_user_failed`)
  }

  const { data: twitterUser } = await userRes.json()
  const rawUsername       = twitterUser.username?.replace(/^@/, '') || ''
  const account_name      = rawUsername ? `@${rawUsername}` : (twitterUser.name || 'X Account')
  const profile_image_url = twitterUser.profile_image_url?.replace('_normal', '_400x400') || null
  const platform_user_id  = twitterUser.id

  const who = await connectorFor(cookieStore, supabase, state)
  if (!who) return NextResponse.redirect(home === '/accounts' ? `${appUrl}/login?redirect=/accounts` : `${appUrl}${home}`)
  const connectWorkspaceId = who.workspaceId
  // By the service key, because a client has no session here. Every read names the owner.
  const db = getSupabaseAdmin()

  // One owner per X account, and a wait before a different
  // SocialMate user can pick it up. Reconnecting your own is always allowed.
  const verdict = await checkReconnect('twitter', platform_user_id, who.userId)
  if (!verdict.allowed) {
    cookieStore.delete('twitter_oauth_state')
    cookieStore.delete('twitter_code_verifier')
    return NextResponse.redirect(
      verdict.reason === 'already_connected'
        ? `${appUrl}${home}?error=twitter_already_connected`
        : `${appUrl}${home}?error=twitter_in_cooldown&until=${encodeURIComponent(verdict.until)}`
    )
  }

  // Upsert connected account
  const { data: existing } = await db
    .from('connected_accounts')
    .select('id, workspace_id')
    .eq('user_id', who.userId)
    .eq('platform', 'twitter')
    .eq('platform_user_id', platform_user_id)
    .maybeSingle()

  // Plan cap on connected accounts per platform. Reconnecting an account this
  // workspace already holds is a token refresh, not a new slot, so it passes.
  if (!existing) {
    const slot = await checkAccountSlot(who.userId, 'twitter', connectWorkspaceId, platform_user_id)
    if (!slot.allowed) {
      return NextResponse.redirect(
        `${appUrl}${home}?error=twitter_plan_limit&limit=${slot.limit}&plan=${slot.plan}`
      )
    }
  }

  if (existing) {
    const { error: updateError } = await db
      .from('connected_accounts')
      // scope too: reconnecting is how an account gains a new permission
      // (media.write, Nov 2026), and the publisher reads it from this row.
      // updated_at too: it is what tells a repeat hit on this callback from a real failure.
      .update({ access_token, refresh_token, expires_at, account_name, profile_image_url, updated_at: new Date().toISOString(), ...(scope ? { scope } : {}) })
      .eq('id', existing.id)
    if (updateError) {
      console.error('[Twitter OAuth] token update failed:', updateError.message)
      return NextResponse.redirect(`${appUrl}${home}?error=twitter_db_error`)
    }
  } else {
    const { error: dbError } = await db
      .from('connected_accounts')
      .insert({
        user_id: who.userId,
        workspace_id: connectWorkspaceId,
        platform: 'twitter',
        platform_user_id,
        account_name,
        profile_image_url,
        access_token,
        refresh_token: refresh_token || null,
        expires_at,
        scope: scope || 'tweet.read tweet.write users.read offline.access media.write',
      })

    if (dbError) {
      console.error('[Twitter OAuth] DB insert error:', dbError)
      return NextResponse.redirect(`${appUrl}${home}?error=twitter_db_error`)
    }
  }

  await markConnected('twitter', platform_user_id, who.userId)

  // Clean up cookies
  cookieStore.delete('twitter_oauth_state')
  cookieStore.delete('twitter_code_verifier')

  if (heldElsewhere(who, existing)) return NextResponse.redirect(`${appUrl}${home}?error=twitter_elsewhere`)
  await tellOwnerConnected(who, 'twitter', account_name)
  return NextResponse.redirect(`${appUrl}${home}?success=twitter_connected`)
}
