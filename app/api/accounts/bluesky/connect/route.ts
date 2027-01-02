export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { checkReconnect, markConnected } from '@/lib/platform-jail'
import { checkAccountSlot } from '@/lib/account-limits'
import { getSignedInUser } from '@/lib/mfa'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { connectorOfClient, tellOwnerConnected } from '@/lib/client-connect'

export async function POST(request: NextRequest) {
  const cookieStore = await cookies()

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

  const body = await request.json().catch(() => ({}))
  const { handle, appPassword } = body

  // From a client's own page the account is the agency's client workspace's
  // (lib/client-connect.ts). Anyone else is whoever is signed in.
  const client = body.clientToken === undefined ? null : await connectorOfClient(body.clientToken)
  const user = client ? { id: client.userId } : body.clientToken === undefined ? (await getSignedInUser(supabase)).data.user : null
  if (!user) {
    return NextResponse.json({ error: body.clientToken === undefined ? 'Unauthorized' : 'This link is no longer on. Ask for a new one.' }, { status: 401 })
  }
  const workspaceId = client ? client.workspaceId : body.workspaceId
  const db = client ? getSupabaseAdmin() : supabase

  if (!handle || !appPassword) {
    return NextResponse.json({ error: 'Handle and app password are required' }, { status: 400 })
  }

  const normalizedHandle = handle.startsWith('@') ? handle.slice(1) : handle

  const sessionRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: normalizedHandle,
      password: appPassword,
    }),
  })

  if (!sessionRes.ok) {
    const err = await sessionRes.json().catch(() => ({}))
    const message = err.message || 'Invalid handle or app password'
    return NextResponse.json({ error: message }, { status: 400 })
  }

  const session = await sessionRes.json()
  const { accessJwt, refreshJwt, did, handle: resolvedHandle } = session

  // One owner per Bluesky account, and a wait before a different SocialMate
  // user can pick it up. Reconnecting your own is always allowed.
  const verdict = await checkReconnect('bluesky', did, user.id)
  if (!verdict.allowed) {
    if (verdict.reason === 'already_connected') {
      return NextResponse.json({ error: 'This Bluesky account is already connected to another SocialMate account.' }, { status: 409 })
    }
    const until = new Date(verdict.until).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    return NextResponse.json({
      error: `This Bluesky account was recently disconnected from another SocialMate account. It can be connected to a new one on ${until}.`,
      cooldown_until: verdict.until,
    }, { status: 429 })
  }

  const profileRes = await fetch(
    `https://bsky.social/xrpc/app.bsky.actor.getProfile?actor=${did}`,
    { headers: { Authorization: `Bearer ${accessJwt}` } }
  )

  let account_name = resolvedHandle
  let profile_image_url: string | null = null

  if (profileRes.ok) {
    const profile = await profileRes.json()
    account_name = profile.displayName || resolvedHandle
    profile_image_url = profile.avatar || null
  }

  // Check for existing account in THIS workspace (or personal if no workspaceId)
  let existingQuery = db
    .from('connected_accounts')
    .select('id')
    .eq('user_id', user.id)
    .eq('platform', 'bluesky')
    .eq('platform_user_id', did)

  if (workspaceId) {
    existingQuery = existingQuery.eq('workspace_id', workspaceId) as typeof existingQuery
  } else {
    existingQuery = existingQuery.is('workspace_id', null) as typeof existingQuery
  }

  const { data: existing } = await existingQuery.maybeSingle()

  // Plan cap on connected accounts per platform. Reconnecting an account this
  // workspace already holds is a token refresh, not a new slot, so it passes.
  if (!existing) {
    const slot = await checkAccountSlot(user.id, 'bluesky', workspaceId ?? null, did)
    if (!slot.allowed) {
      return NextResponse.json({
        error: client ? 'There is no room for another Bluesky account here. Ask the person who sent you this link.' : `Your ${slot.plan} plan allows ${slot.limit} bluesky account${slot.limit === 1 ? '' : 's'}. Disconnect one first, or upgrade.`,
        code:  'plan_limit',
      }, { status: 403 })
    }
  }

  if (existing) {
    await db
      .from('connected_accounts')
      .update({
        access_token: accessJwt,
        refresh_token: refreshJwt,
        account_name,
        profile_image_url,
      })
      .eq('id', existing.id)
  } else {
    const { error: dbError } = await db
      .from('connected_accounts')
      .insert({
        user_id:          user.id,
        platform:         'bluesky',
        platform_user_id: did,
        account_name,
        profile_image_url,
        access_token:     accessJwt,
        refresh_token:    refreshJwt,
        scope:            'atproto',
        workspace_id:     workspaceId ?? null,
      })

    if (dbError) {
      console.error('Bluesky DB error:', dbError)
      return NextResponse.json({ error: 'Failed to save account' }, { status: 500 })
    }
  }

  await markConnected('bluesky', did, user.id)
  if (client) await tellOwnerConnected(client, 'bluesky', account_name)

  return NextResponse.json({ success: true, handle: resolvedHandle, displayName: account_name })
}