export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { revokeGoogleToken } from '@/lib/youtube-channel'
import { getSignedInUser } from '@/lib/mfa'

/**
 * Disconnect a YouTube channel (Nov 28, 2026): end SocialMate's access in the
 * person's Google Account, then delete the tokens and channel details
 * SocialMate keeps. Nothing on YouTube changes.
 *
 * Until Nov 28 the Accounts page deleted the row itself and nothing called
 * this route, so SocialMate stayed listed under the person's Google Account
 * access after they disconnected. YouTube's audit looks at what disconnecting
 * does.
 */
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

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { accountId } = await request.json().catch(() => ({}))
  if (!accountId) {
    return NextResponse.json({ error: 'accountId is required' }, { status: 400 })
  }

  const { data: account, error: lookupError } = await supabase
    .from('connected_accounts')
    .select('id, platform_user_id, access_token, refresh_token')
    .eq('id', accountId)
    .eq('user_id', user.id)
    .eq('platform', 'youtube')
    .maybeSingle()
  if (lookupError) {
    console.error('YouTube disconnect lookup error:', lookupError)
    return NextResponse.json({ error: 'Failed to disconnect account' }, { status: 500 })
  }
  // Already gone: the outcome the person asked for.
  if (!account) return NextResponse.json({ success: true })

  // Revoking ends the grant between this Google account and SocialMate, which
  // every connection of the same channel shares. While another SocialMate
  // account still holds this channel, only this connection's copy is deleted.
  let shared = false
  if (account.platform_user_id) {
    const { count, error: sharedError } = await getSupabaseAdmin()
      .from('connected_accounts')
      .select('id', { count: 'exact', head: true })
      .eq('platform', 'youtube')
      .eq('platform_user_id', account.platform_user_id)
      .neq('id', account.id)
    if (sharedError) console.warn('YouTube disconnect shared-channel check failed:', sharedError.message)
    // When unsure, don't revoke: a lost revoke leaves access the person can
    // remove in their Google Account; a wrong one breaks someone else's posts.
    shared = sharedError ? true : (count ?? 0) > 0
  }
  const revoked = shared ? false : await revokeGoogleToken(account.refresh_token || account.access_token)

  const { error } = await supabase
    .from('connected_accounts')
    .delete()
    .eq('id', account.id)
    .eq('user_id', user.id)
    .eq('platform', 'youtube')

  if (error) {
    console.error('YouTube disconnect error:', error)
    return NextResponse.json({ error: 'Failed to disconnect account' }, { status: 500 })
  }

  return NextResponse.json({ success: true, revoked })
}
