export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { inngest } from '@/lib/inngest'
import { getSignedInUser } from '@/lib/mfa'

/**
 * Records a video TikTok Studio has just finished uploading to TikTok, counts
 * it toward the month, and starts the follow-up that asks TikTok what it did
 * with it (settleTiktokPublishes in lib/inngest.ts).
 *
 * By the time this runs, TikTok has the whole video, and a direct post is
 * already publishing. So it never refuses: it used to answer "quota reached"
 * after the upload, which kept no record of a video that went out anyway, and
 * the Studio's error read like a reason to post it again. Whether Studio's
 * Post now should be held to the monthly cap before the upload is a decision
 * in TODO.md; the scheduled path (/api/tiktok/post) checks before sending.
 *
 * The Studio resends a confirm whose answer never came back
 * (confirmTiktokUpload in lib/tiktok-upload.ts), so one already recorded is
 * answered as done, with no second row, count or follow-up.
 */
export async function POST(request: NextRequest) {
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
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const {
    publish_id,
    open_id,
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
    brand_content_toggle = false,
    brand_organic_toggle = false,
    scheduled_at,
    workspace_id,
    full_caption,
  } = body

  if (!publish_id) return NextResponse.json({ error: 'publish_id required' }, { status: 400 })

  const alreadyRecorded = () => NextResponse.json({ success: true, publish_id, recorded: true, duplicate: true })

  // A resent confirm whose first try landed: the row is already there.
  const { data: earlier, error: earlierError } = await getSupabaseAdmin()
    .from('tiktok_posts')
    .select('id')
    .eq('tiktok_post_id', publish_id)
    .eq('user_id', user.id)
    .limit(1)
  if (earlierError) console.warn('[tiktok/confirm-upload] could not check for an earlier confirm:', earlierError.message)
  if (earlier && earlier.length > 0) return alreadyRecorded()

  const { data: ws, error: wsError } = await getSupabaseAdmin()
    .from('workspaces')
    .select('tiktok_videos_this_month, tiktok_quota_reset_at')
    .eq('owner_id', user.id)
    .eq('is_personal', true)
    .maybeSingle()
  if (wsError) console.warn('[tiktok/confirm-upload] could not read this month\'s TikTok count:', wsError.message)

  let videosThisMonth = ws?.tiktok_videos_this_month ?? 0

  const resetAt = ws?.tiktok_quota_reset_at ? new Date(ws.tiktok_quota_reset_at) : new Date(0)
  const now = new Date()
  if (now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear()) {
    videosThisMonth = 0
    const { error: resetError } = await getSupabaseAdmin()
      .from('workspaces')
      .update({ tiktok_videos_this_month: 0, tiktok_quota_reset_at: now.toISOString().slice(0, 10) })
      .eq('owner_id', user.id)
      .eq('is_personal', true)
    if (resetError) console.warn('[tiktok/confirm-upload] monthly count reset failed:', resetError.message)
  }

  const captionToStore = full_caption || post_caption

  // The error here was discarded, and the route returned success regardless.
  // video_storage_path and video_url are both NOT NULL, and FILE_UPLOAD has
  // neither — TikTok holds the bytes, we never do — so every insert since the
  // switch away from PULL_FROM_URL on 5 May was rejected and every caller was
  // told it worked. tiktok_posts stopped gaining rows that day and nobody
  // found out, because the upload itself genuinely succeeds.
  const { error: insertError } = await getSupabaseAdmin()
    .from('tiktok_posts')
    .insert({
      user_id:                user.id,
      workspace_id:           workspace_id || null,
      video_storage_path:     null,
      video_url:              null,
      video_size_bytes:       video_size_bytes || null,
      video_duration_seconds: video_duration_seconds || null,
      post_caption:           captionToStore,
      hashtags,
      caption_overlay,
      caption_position,
      caption_color,
      active_filter,
      sound_id:               sound_id || null,
      sound_name:             sound_name || null,
      privacy_level,
      disable_duet,
      disable_comment,
      disable_stitch,
      brand_content_toggle:   !!brand_content_toggle,
      brand_organic_toggle:   !!brand_organic_toggle,
      scheduled_at:           scheduled_at || null,
      status:                 scheduled_at ? 'scheduled' : 'publishing',
      tiktok_post_id:         publish_id,
      tiktok_account_open_id: open_id || null,
    })

  // A resend that met the original in flight, once tiktok_posts has a unique
  // index on tiktok_post_id (supabase/tiktok_posts_publish_id_unique_nov27.sql).
  if (insertError?.code === '23505') return alreadyRecorded()

  // Deliberately not a 500. The video is already at TikTok by this point, so
  // reporting failure would be a lie in the other direction. But the row is
  // what publish-status polls, so without it the post is untrackable and the
  // studio can never say whether TikTok accepted it. Say so.
  if (insertError) {
    console.error('[tiktok/confirm-upload] could not record the post:', insertError.message)
  }

  // The Studio asks TikTok whether the video published for two minutes, and
  // only while the creator keeps the page open. This keeps asking after they
  // leave (settleTiktokPublishes in lib/inngest.ts). Until Nov 18, 2026 nothing
  // did, and a creator who closed the tab left the post on "Sending" for good.
  // The id makes Inngest drop a second event for the same upload.
  if (!insertError && !scheduled_at) {
    try {
      await inngest.send({ id: `tiktok-uploaded-${publish_id}`, name: 'tiktok/uploaded', data: { publishId: publish_id, userId: user.id } })
    } catch (err) {
      console.warn('[tiktok/confirm-upload] follow-up event failed; the daily sweep will settle it:', err)
    }
  }

  const { error: quotaError } = await getSupabaseAdmin()
    .from('workspaces')
    .update({ tiktok_videos_this_month: videosThisMonth + 1 })
    .eq('owner_id', user.id)
    .eq('is_personal', true)
  if (quotaError) console.warn('[tiktok/confirm-upload] quota increment failed:', quotaError.message)

  return NextResponse.json({
    success: true,
    publish_id,
    recorded: !insertError,
    ...(insertError ? { warning: 'The video reached TikTok but we could not record it, so its status cannot be tracked here.' } : {}),
  })
}
