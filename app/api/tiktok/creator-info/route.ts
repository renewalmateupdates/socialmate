export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getValidAccessToken, tiktokAccountsIn } from '@/lib/tiktok-auth'
import { getSignedInUser } from '@/lib/mfa'

/**
 * What this creator's TikTok account will and will not allow.
 *
 * TikTok's content sharing audit is largely a check that the posting UI honours
 * this response rather than inventing its own options. It was being fetched and
 * then discarded — the studio read the avatar and the name and nothing else —
 * so the privacy list was hardcoded, the duration cap was a constant, and the
 * duet/stitch/comment toggles moved freely even for creators whose account has
 * them switched off.
 *
 * Returned as explicit fields rather than a passthrough blob, so a missing one
 * is visible here instead of silently undefined three layers up.
 */

interface CreatorInfo {
  creator_avatar_url?: string
  creator_username?: string
  creator_nickname?: string
  privacy_level_options?: string[]
  comment_disabled?: boolean
  duet_disabled?: boolean
  stitch_disabled?: boolean
  max_video_post_duration_sec?: number
}

// Only used when TikTok cannot be reached. Deliberately the most restrictive
// reading: no privacy option is assumed available, so the UI asks rather than
// guesses, and interactions are treated as off rather than on.
const CONSERVATIVE: Required<Pick<CreatorInfo,
  'privacy_level_options' | 'comment_disabled' | 'duet_disabled' | 'stitch_disabled' | 'max_video_post_duration_sec'>> = {
  privacy_level_options: [],
  comment_disabled: true,
  duet_disabled: true,
  stitch_disabled: true,
  max_video_post_duration_sec: 600,
}

export async function GET(request: Request) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (s) => s.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ connected: false })

  // The accounts of the workspace Studio is open in (#948), and the one picked
  // there when it has several. No workspace_id means an older page: a sole
  // account, else the personal ones. This was .maybeSingle(), which errored
  // for anyone with two TikToks and showed them "not connected".
  const params = new URL(request.url).searchParams
  const wsParam = params.get('workspace_id')
  const workspaceId = wsParam === null ? undefined : (wsParam || null)
  const { data: rows, error } = await getSupabaseAdmin()
    .from('connected_accounts')
    .select('id, account_name, profile_image_url, platform_user_id, workspace_id, created_at')
    .eq('user_id', user.id)
    .eq('platform', 'tiktok')
    .order('created_at', { ascending: true })
  const mine = tiktokAccountsIn(rows ?? [], workspaceId)
  // One picked and since disconnected: the first, and the screen names it.
  const account = mine.find(a => a.id === params.get('account_id')) ?? mine[0]
  const accounts = mine.map(a => ({
    id: a.id, name: a.account_name, avatar_url: a.profile_image_url, open_id: a.platform_user_id, connected_at: a.created_at,
  }))

  if (error) console.warn('[tiktok/creator-info] account lookup failed:', error.message)
  if (!account) return NextResponse.json({ connected: false })

  // Shared helper rather than a second copy of the refresh logic. The copy that
  // used to live here carried the same bug: it only refreshed when expires_at
  // was set, so a row without one presented a dead token forever.
  const auth = await getValidAccessToken(user.id, workspaceId, account.platform_user_id)
  if (!auth.ok) {
    return NextResponse.json({
      connected: true,
      accounts,
      account_id:   account.id,
      account_name: account.account_name,
      avatar_url:   account.profile_image_url,
      open_id:      account.platform_user_id,
      creator_info: CONSERVATIVE,
      info_error:   auth.message,
    })
  }

  let info: CreatorInfo | null = null
  // TikTok's reason when it will not take posts from this creator right now
  // (spam_risk_too_many_posts, reached_active_user_cap, ...). The guidelines
  // require telling the creator to try later; without the code, the studio
  // could only say "could not reach TikTok, reconnect", which was wrong advice.
  let infoErrorCode: string | null = null
  try {
    const res = await fetch('https://open.tiktokapis.com/v2/post/publish/creator_info/query/', {
      method: 'POST',
      headers: {
        Authorization:  `Bearer ${auth.token}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      cache: 'no-store',
    })
    if (res.ok) {
      const data = await res.json()
      info = (data?.data ?? null) as CreatorInfo | null
    } else {
      const body = await res.text().catch(() => '')
      try { infoErrorCode = JSON.parse(body)?.error?.code ?? null } catch { /* not JSON */ }
      console.warn('[tiktok/creator-info] query failed:', res.status, body.slice(0, 200))
    }
  } catch (err) {
    console.warn('[tiktok/creator-info] query threw (non-fatal):', err)
  }

  return NextResponse.json({
    connected:    true,
    accounts,
    account_id:   account.id,
    // TikTok's own nickname is the name the audit expects to see on the screen.
    account_name: info?.creator_nickname || account.account_name,
    avatar_url:   info?.creator_avatar_url || account.profile_image_url,
    username:     info?.creator_username ?? null,
    open_id:      account.platform_user_id,
    creator_info: {
      privacy_level_options:       info?.privacy_level_options ?? CONSERVATIVE.privacy_level_options,
      comment_disabled:            info?.comment_disabled ?? CONSERVATIVE.comment_disabled,
      duet_disabled:               info?.duet_disabled ?? CONSERVATIVE.duet_disabled,
      stitch_disabled:             info?.stitch_disabled ?? CONSERVATIVE.stitch_disabled,
      max_video_post_duration_sec: info?.max_video_post_duration_sec ?? CONSERVATIVE.max_video_post_duration_sec,
    },
    // Tells the client whether the values above are TikTok's answer or our
    // fallback, so it can say "we could not reach TikTok" instead of showing
    // an empty privacy list as though the account had no options.
    info_ok: info !== null,
    info_error_code: infoErrorCode,
  })
}
