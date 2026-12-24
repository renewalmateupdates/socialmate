export const dynamic = 'force-dynamic'
import { isInternalEmail } from '@/lib/internal-accounts'
import { INTERNAL_TIKTOK_VIDEOS } from '@/lib/tiktok-pack'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getValidAccessToken, keepTiktokAccount, TIKTOK_ACCOUNT_GONE } from '@/lib/tiktok-auth'
import { resolveWorkspacePlan, PLAN_TIKTOK_VIDEOS } from '@/lib/plan'
import { buildTikTokCaption } from '@/lib/tiktok-studio'
import { inngest } from '@/lib/inngest'
import {
  TIKTOK_PACK, TIKTOK_PACK_PRICE, givePackVideoBack, packOfferMessage, takePackVideo, tiktokAllowance,
} from '@/lib/tiktok-pack'
import { getSignedInUser } from '@/lib/mfa'
import { ownsMediaPath } from '@/lib/media-paths'
import { isOpenSlot } from '@/lib/tiktok-slots'
import { recordFunnel } from '@/lib/usage'

export async function POST(request: NextRequest) {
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

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const {
    video_url,
    video_storage_path,
    video_size_bytes,
    video_duration_seconds,
    post_caption      = '',
    hashtags          = [],
    caption_overlay   = '',
    caption_position  = 'bottom',
    caption_color     = '#ffffff',
    active_filter     = 'None',
    sound_id,
    sound_name,
    privacy_level     = 'PUBLIC_TO_EVERYONE',
    disable_duet      = false,
    disable_comment   = false,
    disable_stitch    = false,
    // Commercial content disclosure -- TikTok labels the post from these and
    // requires them collected before any direct post, immediate or scheduled.
    brand_content_toggle = false,
    brand_organic_toggle = false,
    scheduled_at,
    workspace_id,
    // A TikTok slot (lib/tiktok-slots.ts) this video belongs to: its row is
    // filled in instead of a new one being made.
    slot_id,
    // The TikTok account on Video Studio's screen.
    open_id,
  } = body

  if (!video_url || !video_storage_path) {
    return NextResponse.json({ error: 'video_url and video_storage_path are required' }, { status: 400 })
  }
  // This path is deleted later with the server key (cancelling, the cleanup job).
  if (!ownsMediaPath(user.id, video_storage_path)) {
    return NextResponse.json({ error: 'That upload is not yours. Add the video again.' }, { status: 400 })
  }

  // A slot must still be this creator's and still waiting for its video, and
  // is checked before any count or pack video is touched.
  const slotId: string | null = typeof slot_id === 'string' && slot_id ? slot_id : null
  if (slotId) {
    const { data: slot, error: slotErr } = await getSupabaseAdmin()
      .from('tiktok_posts')
      .select('*')
      .eq('id', slotId)
      .eq('user_id', user.id)
      .maybeSingle()
    if (slotErr) {
      console.warn('[tiktok/post] slot read failed:', slotErr.message)
      return NextResponse.json({ error: 'Could not read your planned TikTok. Try again.' }, { status: 500 })
    }
    if (!slot || !isOpenSlot(slot)) {
      return NextResponse.json({ error: 'That planned TikTok already has a video or was deleted. Reload Video Studio.' }, { status: 409 })
    }
  }

  // Same accepted values and same private-direction fallback as init-upload --
  // an unrecognised value is rejected by TikTok with an opaque error, and if
  // this is going to be wrong it must be wrong in the private direction.
  const TIKTOK_PRIVACY = [
    'PUBLIC_TO_EVERYONE',
    'MUTUAL_FOLLOW_FRIENDS',
    'FOLLOWER_OF_CREATOR',
    'SELF_ONLY',
  ]
  const effectivePrivacy = TIKTOK_PRIVACY.includes(privacy_level)
    ? privacy_level
    : 'SELF_ONLY'

  // TikTok rejects branded content that is visible only to the creator, so
  // that combination is refused here with a reason rather than passed on to
  // come back as an opaque API error -- or, worse for a scheduled post,
  // accepted now and rejected by TikTok hours later with nobody watching.
  if (brand_content_toggle && effectivePrivacy === 'SELF_ONLY') {
    return NextResponse.json({
      error: 'Branded content cannot be visible to only you. Choose a different audience.',
    }, { status: 400 })
  }

  // The account this video is for, kept on its row so a scheduled one goes out
  // from it whatever is connected later. Checked before anything is counted.
  const openId = typeof open_id === 'string' && open_id ? open_id : null
  const kept = await keepTiktokAccount(user.id, workspace_id || null, openId)
  if (kept.gone) {
    return NextResponse.json({ error: TIKTOK_ACCOUNT_GONE, code: 'account_gone' }, { status: 409 })
  }

  // Check quota — resolved through resolveWorkspacePlan, not a bare user_settings
  // read, so a workspace-specific plan override isn't silently ignored the way
  // workspaces.plan was for the first paying customer (see lib/plan.ts).
  const plan  = await resolveWorkspacePlan(getSupabaseAdmin(), user.id, workspace_id || null)
  // Our own accounts post each brand's clips (Joshua, Dec 17, 2026). TikTok
  // still holds every account to about 15 posts a day.
  const quota = isInternalEmail(user.email) ? INTERNAL_TIKTOK_VIDEOS : (PLAN_TIKTOK_VIDEOS[plan] ?? PLAN_TIKTOK_VIDEOS.free)

  const { data: ws, error: wsErr } = await getSupabaseAdmin()
    .from('workspaces')
    .select('id, tiktok_videos_this_month, tiktok_booster_credits, tiktok_quota_reset_at')
    .eq('owner_id', user.id)
    .eq('is_personal', true)
    .limit(1)
    .maybeSingle()
  if (wsErr) console.warn('[tiktok/post] TikTok count read failed:', wsErr.message)

  let videosThisMonth  = ws?.tiktok_videos_this_month ?? 0
  // Videos left in the creator's TikTok packs (lib/tiktok-pack.ts).
  const packVideos     = Math.max(0, ws?.tiktok_booster_credits ?? 0)

  // Reset monthly counter if needed
  const resetAt = ws?.tiktok_quota_reset_at
    ? new Date(ws.tiktok_quota_reset_at)
    : new Date(0)
  const now = new Date()
  if (now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear()) {
    videosThisMonth = 0
    await getSupabaseAdmin()
      .from('workspaces')
      .update({ tiktok_videos_this_month: 0, tiktok_quota_reset_at: now.toISOString().slice(0, 10) })
      .eq('owner_id', user.id)
      .eq('is_personal', true)
  }

  // The month's videos first, then the creator's pack. This used to add the
  // pack to the month's allowance (quota - used + credits) and never take
  // anything from it, so a pack would have been a free raise every month.
  const allowance = tiktokAllowance(quota, videosThisMonth, packVideos)
  if (!allowance.allowed) {
    const planName = plan.charAt(0).toUpperCase() + plan.slice(1)
    return NextResponse.json({
      error: packOfferMessage(quota, planName),
      quota_exhausted: true,
      pack: { videos: TIKTOK_PACK.videos, price: TIKTOK_PACK_PRICE },
    }, { status: 429 })
  }

  // Taken before the post row exists, so two requests can't spend the same
  // pack video. Every way this request fails from here gives it back.
  if (allowance.usesPack && !(ws && await takePackVideo(getSupabaseAdmin(), ws.id, packVideos))) {
    return NextResponse.json({
      error: 'Your TikTok pack changed while this was saving. Try again.',
    }, { status: 409 })
  }

  // The caption plus any Hashtags-box tags it doesn't already have.
  const fullCaption = buildTikTokCaption(post_caption, hashtags as string[])

  // Create tiktok_posts record, or fill in the slot's row. The slot write only
  // matches while the row is still a slot, so two tabs can't both use it.
  const postRow = {
    user_id:               user.id,
    workspace_id:          workspace_id || null,
    tiktok_account_open_id: kept.openId,
    video_storage_path,
    video_url,
    video_size_bytes:      video_size_bytes || null,
    video_duration_seconds: video_duration_seconds || null,
    post_caption:          fullCaption,
    hashtags,
    caption_overlay,
    caption_position,
    caption_color,
    active_filter,
    sound_id:              sound_id || null,
    sound_name:            sound_name || null,
    privacy_level:         effectivePrivacy,
    disable_duet,
    disable_comment,
    disable_stitch,
    brand_content_toggle,
    brand_organic_toggle,
    scheduled_at:          scheduled_at || null,
    status:                scheduled_at ? 'scheduled' : 'publishing',
    // Named only when true, so the column (supabase/tiktok_pack_nov28.sql)
    // is needed only by a video that uses a pack.
    ...(allowance.usesPack && { used_pack_video: true }),
  }
  const { data: tikPost, error: insertErr } = slotId
    ? await getSupabaseAdmin()
        .from('tiktok_posts')
        // A missed slot's note goes once it has its video.
        .update({ ...postRow, error_message: null })
        .eq('id', slotId)
        .eq('user_id', user.id)
        .eq('status', 'draft')
        .is('video_url', null)
        .select('id')
        .maybeSingle()
    : await getSupabaseAdmin()
        .from('tiktok_posts')
        .insert(postRow)
        .select('id')
        .single()

  if (insertErr || !tikPost) {
    if (insertErr) console.error('[tiktok/post] could not save the post:', insertErr.message)
    if (allowance.usesPack) await givePackVideoBack(getSupabaseAdmin(), user.id, 'tiktok/post')
    if (slotId && !insertErr) {
      return NextResponse.json({ error: 'That planned TikTok already has a video or was deleted. Reload Video Studio.' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Failed to create post record' }, { status: 500 })
  }
  if (slotId) recordFunnel(getSupabaseAdmin(), user.id, 'tiktok_slot_video_added', { mode: scheduled_at ? 'schedule' : 'now' })

  // If scheduled, return immediately. publishScheduledTiktokPosts sleeps until
  // the scheduled time; its hourly cron is the backstop if this send fails.
  // A video that took a pack video doesn't count against the month.
  if (scheduled_at) {
    if (!allowance.usesPack) {
      const { error: countErr } = await getSupabaseAdmin()
        .from('workspaces')
        .update({ tiktok_videos_this_month: videosThisMonth + 1 })
        .eq('owner_id', user.id)
        .eq('is_personal', true)
      if (countErr) console.warn('[tiktok/post] quota increment failed:', countErr.message)
    }

    try {
      await inngest.send({ name: 'tiktok/scheduled', data: { tiktokPostId: tikPost.id, scheduledAt: scheduled_at } })
    } catch (err) {
      console.warn('[tiktok/post] schedule event failed; the hourly backstop will send it:', err)
    }

    return NextResponse.json({ success: true, tiktok_post_id: tikPost.id, scheduled: true })
  }

  // Publish now — call TikTok API via PULL_FROM_URL
  const auth = await getValidAccessToken(user.id, workspace_id || null, openId)
  if (!auth.ok) {
    await getSupabaseAdmin()
      .from('tiktok_posts')
      .update({ status: 'failed', error_message: auth.message })
      .eq('id', tikPost.id)
    if (allowance.usesPack) await givePackVideoBack(getSupabaseAdmin(), user.id, 'tiktok/post')
    return NextResponse.json({ error: auth.message }, { status: 400 })
  }

  const postBody: Record<string, unknown> = {
    post_info: {
      title:                fullCaption,
      privacy_level:        effectivePrivacy,
      disable_duet,
      disable_comment,
      disable_stitch,
      video_cover_timestamp_ms: 0,
    },
    source_info: {
      source:    'PULL_FROM_URL',
      video_url,
    },
  }

  if (sound_id && sound_id !== 'original') {
    (postBody.post_info as Record<string, unknown>).music_id = sound_id
  }

  if (brand_content_toggle || brand_organic_toggle) {
    (postBody.post_info as Record<string, unknown>).brand_content_toggle = !!brand_content_toggle
    ;(postBody.post_info as Record<string, unknown>).brand_organic_toggle = !!brand_organic_toggle
  }

  const tikRes = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${auth.token}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(postBody),
  })

  const tikData = await tikRes.json().catch(() => ({}))

  if (!tikRes.ok) {
    const errCode = tikData?.error?.code    || 'unknown'
    const errMsg  = tikData?.error?.message || `TikTok API error ${tikRes.status}`
    // Same two gates as init-upload: production access vs. the content sharing
    // audit. Until the audit passes, an unaudited client may only post to a
    // private TikTok account — this is not the integration breaking.
    const friendlyMsg = errCode === 'unaudited_client_can_only_post_to_private_accounts'
      ? 'TikTok will not let SocialMate post publicly yet. Our app is pending ' +
        "TikTok's content sharing audit, and until it passes, direct posts can " +
        'only go to a private TikTok account. Set your TikTok account back to ' +
        'private, or use Send to TikTok drafts instead.'
      : errMsg
    await getSupabaseAdmin()
      .from('tiktok_posts')
      .update({ status: 'failed', error_message: friendlyMsg })
      .eq('id', tikPost.id)
    if (allowance.usesPack) await givePackVideoBack(getSupabaseAdmin(), user.id, 'tiktok/post')
    return NextResponse.json({ error: friendlyMsg, code: errCode }, { status: 502 })
  }

  const publishId: string = tikData?.data?.publish_id ?? ''

  // TikTok accepted the video; it has not published it. It still has to pull
  // the file and process it, and can reject it then. Until Nov 18, 2026 this
  // wrote 'published' (and mirrored the post) right here. The row now stays
  // 'publishing' with its publish id, and settleTiktokPublishes in
  // lib/inngest.ts records what TikTok decides and tells the creator.
  const { error: sentErr } = await getSupabaseAdmin()
    .from('tiktok_posts')
    .update({ tiktok_post_id: publishId, tiktok_account_open_id: auth.openId })
    .eq('id', tikPost.id)
  if (sentErr) console.error('[tiktok/post] could not record the publish id:', sentErr.message)

  if (!sentErr && publishId) {
    try {
      await inngest.send({ name: 'tiktok/uploaded', data: { publishId, userId: user.id } })
    } catch (err) {
      console.warn('[tiktok/post] follow-up event failed; the daily sweep will settle it:', err)
    }
  }

  // Increment quota usage, unless it took a pack video.
  if (!allowance.usesPack) {
    const { error: quotaErr } = await getSupabaseAdmin()
      .from('workspaces')
      .update({ tiktok_videos_this_month: videosThisMonth + 1 })
      .eq('owner_id', user.id)
      .eq('is_personal', true)
    if (quotaErr) console.warn('[tiktok/post] quota increment failed:', quotaErr.message)
  }

  return NextResponse.json({
    success:        true,
    tiktok_post_id: publishId,
    publish_id:     publishId,
  })
}
