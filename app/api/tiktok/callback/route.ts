export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse, after } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { checkReconnect, markConnected } from '@/lib/platform-jail'
import { checkAccountSlot } from '@/lib/account-limits'
import { connectHome, connectorFor, heldElsewhere, tellOwnerConnected } from '@/lib/client-connect'
import { checkOAuthState, connectedJustNow, connectedMoments } from '@/lib/oauth-state'

/**
 * What TikTok's visit ended with, written here because the page that used to be
 * the only witness may never load. After the response, so it costs no time.
 */
function recordReturn(userId: string, result: string) {
  after(async () => {
    const { error } = await getSupabaseAdmin().from('usage_events')
      .insert({ user_id: userId, event_type: 'funnel_connect_returned', metadata: { platform: 'tiktok', result } })
    if (error) console.warn('[TikTok OAuth] return event not recorded:', error.message)
  })
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code  = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')
  const appUrl     = process.env.NEXT_PUBLIC_APP_URL!
  const clientKey    = process.env.TIKTOK_CLIENT_KEY!
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET!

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

  // Accounts, or the client's own page when they started this there (lib/client-connect.ts).
  const home = connectHome(cookieStore, state)
  const who = await connectorFor(cookieStore, supabase, state)
  // Back in a browser with no session, usually because TikTok's app opened the
  // phone's default one. /accounts would drop the reason on its way to sign-in.
  if (!who) {
    if (home !== '/accounts') return NextResponse.redirect(`${appUrl}${home}`)
    console.warn('[TikTok OAuth] came back to a browser with no session')
    return NextResponse.redirect(`${appUrl}/login?redirect=/accounts&link=connect-elsewhere`)
  }
  const land = (query: string, result: string) => {
    // The funnel counts people who signed up, and a client hasn't.
    if (!who.client) recordReturn(who.userId, result)
    return NextResponse.redirect(`${appUrl}${home}?${query}`)
  }

  if (error || !code) return land('error=tiktok_denied', 'denied')

  const stateCheck = checkOAuthState(cookieStore.get('tiktok_oauth_state')?.value, state)
  if (!stateCheck.ok) {
    // Most of these were a second hit on this callback seconds after a connect
    // that worked (lib/oauth-state.ts). If this person's TikTok row was just
    // written, show them the success they missed. Nothing is linked here.
    if (await connectedJustNow(getSupabaseAdmin(), who.userId, 'tiktok')) return land('success=tiktok_connected', 'repeat')
    return land(`error=tiktok_${stateCheck.reason}`, stateCheck.reason)
  }

  // Exchange code for tokens
  const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_key:    clientKey,
      client_secret: clientSecret,
      code,
      grant_type:    'authorization_code',
      redirect_uri:  `${appUrl}/api/tiktok/callback`,
    }),
  })

  const token = await tokenRes.json().catch(() => null)
  // TikTok refuses a code with HTTP 200 and { error: 'invalid_grant' } (checked
  // Dec 22, 2026), so tokenRes.ok says nothing. Read as a success, a spent code
  // had no open_id, looked like a second TikTok account, and told people who had
  // connected seconds before that they were over their plan's limit.
  if (!tokenRes.ok || !token?.access_token || !token?.open_id) {
    console.error('[TikTok OAuth] Token exchange failed:', tokenRes.status, token?.error, token?.error_description)
    // Two hits on this callback at once: the other one spent the code.
    if (await connectedMoments(getSupabaseAdmin(), who.userId, 'tiktok')) return land('success=tiktok_connected', 'repeat')
    return land('error=tiktok_token_failed', 'token_failed')
  }

  const { access_token, refresh_token, expires_in, open_id, scope } = token

  const expires_at = expires_in
    ? new Date(Date.now() + expires_in * 1000).toISOString()
    : null

  // Fetch TikTok user info.
  //
  // Only ask for fields `user.info.basic` actually grants. `username` belongs to
  // `user.info.profile`, which this app has never held, and TikTok rejects the
  // *entire* request with 400 when any single requested field is out of scope.
  // That is why every TikTok row in production is named the literal placeholder
  // "TikTok Account": the call has failed for every user since launch, and the
  // failure looked exactly like a user with no display name.
  const BASIC_FIELDS = 'open_id,union_id,avatar_url,display_name'
  const userRes = await fetch(
    `https://open.tiktokapis.com/v2/user/info/?fields=${BASIC_FIELDS}`,
    { headers: { Authorization: `Bearer ${access_token}` } }
  )

  let displayName    = 'TikTok Account'
  let avatarUrl: string | null = null

  if (userRes.ok) {
    const userData = await userRes.json()
    displayName = userData?.data?.user?.display_name || 'TikTok Account'
    avatarUrl   = userData?.data?.user?.avatar_url   || null
  } else {
    // Keep the reason visible. If TikTok ever changes what basic grants, this
    // silently reverts to unnamed accounts and nothing else would say so.
    const detail = await userRes.text().catch(() => '')
    console.warn(`[TikTok OAuth] user/info failed (${userRes.status}):`, detail.slice(0, 300))
  }

  const account_name = displayName

  const connectWorkspaceId = who.workspaceId

  const platformUserId = open_id as string

  // One owner per TikTok account, and a wait before a different
  // SocialMate user can pick it up. Reconnecting your own is always allowed.
  const verdict = await checkReconnect('tiktok', platformUserId, who.userId)
  if (!verdict.allowed) {
    cookieStore.delete('tiktok_oauth_state')
    return verdict.reason === 'already_connected'
      ? land('error=tiktok_already_connected', 'already_connected')
      : land(`error=tiktok_in_cooldown&until=${encodeURIComponent(verdict.until)}`, 'in_cooldown')
  }

  // Upsert connected_account. Not .maybeSingle(): once two rows existed it
  // errored, the error was dropped, and every reconnect inserted another copy
  // (one account was saved three times in 10 seconds on Dec 6, 2026). A failed
  // read stops here instead of adding a row.
  const { data: existingRows, error: existingErr } = await getSupabaseAdmin()
    .from('connected_accounts')
    .select('id, workspace_id')
    .eq('user_id', who.userId)
    .eq('platform', 'tiktok')
    .eq('platform_user_id', platformUserId)
    .order('created_at', { ascending: true })
    .limit(1)
  if (existingErr) {
    console.error('[TikTok OAuth] existing-account lookup failed:', existingErr.message)
    return land('error=tiktok_db_error', 'db_error')
  }
  const existing = existingRows?.[0] ?? null

  // Plan cap. Reconnects of an account already held pass through; only a NEW
  // open_id consumes a slot. This callback in particular never had a cap and
  // never returned the user to /accounts, so the page's own client-side check
  // never saw the connection either — which is how a free workspace ended up
  // with two TikTok accounts.
  if (!existing) {
    const slot = await checkAccountSlot(who.userId, 'tiktok', connectWorkspaceId, platformUserId)
    if (!slot.allowed) {
      cookieStore.delete('tiktok_oauth_state')
      return land(`error=tiktok_plan_limit&limit=${slot.limit}&plan=${slot.plan}`, 'plan_limit')
    }
  }

  if (existing) {
    const { error: updateErr } = await getSupabaseAdmin()
      .from('connected_accounts')
      // updated_at is set explicitly: it is what tells a repeat hit on this
      // callback from a real failure (see the state check above).
      .update({ access_token, refresh_token, expires_at, account_name, profile_image_url: avatarUrl, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
    if (updateErr) {
      console.error('[TikTok OAuth] saving the new token failed:', updateErr.message)
      return land('error=tiktok_db_error', 'db_error')
    }
  } else {
    const { error: dbError } = await getSupabaseAdmin()
      .from('connected_accounts')
      .insert({
        user_id:          who.userId,
        workspace_id:     connectWorkspaceId,
        platform:         'tiktok',
        platform_user_id: platformUserId,
        account_name,
        profile_image_url: avatarUrl,
        access_token,
        refresh_token:    refresh_token || null,
        expires_at,
        scope:            scope || 'user.info.basic,video.publish,video.upload',
      })

    if (dbError) {
      console.error('[TikTok OAuth] DB insert error:', dbError)
      return land('error=tiktok_db_error', 'db_error')
    }
  }

  await markConnected('tiktok', platformUserId, who.userId)

  cookieStore.delete('tiktok_oauth_state')

  // Land on /accounts, not straight into the studio. Every other callback
  // returns here with ?success=<platform>_connected, and app/accounts/page.tsx
  // is the one place connect outcomes are recorded for /admin/funnel. Skipping
  // it meant TikTok connects — successes and failures both — were invisible in
  // the funnel that exists to explain why 62 of 74 accounts never connect
  // anything. That page records the connect, then forwards TikTok on to the
  // studio by itself.
  if (heldElsewhere(who, existing)) return land('error=tiktok_elsewhere', 'elsewhere')
  await tellOwnerConnected(who, 'tiktok', account_name)
  return land('success=tiktok_connected', 'connected')
}
