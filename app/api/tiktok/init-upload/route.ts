export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getValidAccessToken } from '@/lib/tiktok-auth'
import { tiktokChunkPlan } from '@/lib/tiktok-chunks'
import { buildTikTokCaption } from '@/lib/tiktok-studio'
import { friendlyTiktokError } from '@/lib/tiktok-scheduled'
import { getSignedInUser } from '@/lib/mfa'

// Every failure answers with JSON and a `code`, so Video Studio can show it and
// the funnel can record it. On Nov 9 a new user's Post now failed here, and the
// funnel could only say "init": TikTok's own errors carried a code, ours didn't,
// and an exception came back as a bare 500 page Studio could not read.
export async function POST(request: NextRequest) {
  try {
    return await initUpload(request)
  } catch (err) {
    console.error('[tiktok/init-upload] unexpected error:', err)
    return NextResponse.json({
      error: 'Could not start the upload with TikTok. Try again in a minute.',
      code:  'server_error',
    }, { status: 500 })
  }
}

async function initUpload(request: NextRequest) {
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
  if (!user) {
    return NextResponse.json({ error: 'You are signed out. Sign in again and retry.', code: 'signed_out' }, { status: 401 })
  }

  const body = await request.json()
  const {
    video_size,
    post_caption    = '',
    hashtags        = [],
    privacy_level   = 'PUBLIC_TO_EVERYONE',
    disable_duet    = false,
    disable_comment = false,
    disable_stitch  = false,
    sound_id,
    video_cover_timestamp_ms = 0,
    // Commercial content disclosure. TikTok labels the post from these, and
    // requires the app to collect them before a direct post.
    brand_content_toggle = false,
    brand_organic_toggle = false,
    // 'direct' publishes straight to the profile. 'inbox' drops the video into
    // the creator's TikTok drafts so they finish it in the TikTok app — which
    // is the only place TikTok's sound library can legally be applied.
    destination = 'direct',
  } = body

  if (!video_size) return NextResponse.json({ error: 'video_size required', code: 'video_size_required' }, { status: 400 })
  const plan = tiktokChunkPlan(Number(video_size))

  // The workspace Studio posts from (#948) and the account shown on its screen.
  const auth = await getValidAccessToken(
    user.id,
    typeof body.workspace_id === 'string' && body.workspace_id ? body.workspace_id : null,
    typeof body.open_id === 'string' ? body.open_id : null,
  )
  if (!auth.ok) return NextResponse.json({ error: auth.message, code: auth.reason }, { status: 400 })

  // Tags already typed into the caption are skipped, so filling in both the
  // caption and the Hashtags box no longer posts every tag twice.
  const fullCaption = buildTikTokCaption(post_caption, hashtags as string[])

  // TikTok's accepted privacy values. Anything unrecognised falls back to
  // SELF_ONLY: an unknown value is rejected by TikTok with an opaque error, and
  // if this is going to be wrong it must be wrong in the private direction.
  //
  // This used to be a hard `= 'SELF_ONLY'` override, correct while the app was
  // unaudited, with a comment saying to remove it once review passed. Review
  // passed on 17 May 2026 and the override stayed. Every video posted through
  // SocialMate since then went out private no matter which option the creator
  // chose, while confirm-upload recorded their actual choice in our database —
  // so the record said Public and TikTok had been told otherwise.
  const TIKTOK_PRIVACY = [
    'PUBLIC_TO_EVERYONE',
    'MUTUAL_FOLLOW_FRIENDS',
    'FOLLOWER_OF_CREATOR',
    'SELF_ONLY',
  ]
  const effectivePrivacy = TIKTOK_PRIVACY.includes(privacy_level)
    ? privacy_level
    : 'SELF_ONLY'

  const postInfo: Record<string, unknown> = {
    title:                    fullCaption,
    privacy_level:            effectivePrivacy,
    disable_duet,
    disable_comment,
    disable_stitch,
    // Was hardcoded to 0, so every video's thumbnail was its literal first
    // frame — very often black, since that is where most clips fade in from.
    // The studio now sends the frame the creator picked, measured from the
    // start of the trimmed clip that actually gets uploaded.
    video_cover_timestamp_ms: Math.max(0, Math.round(Number(video_cover_timestamp_ms) || 0)),
  }
  if (sound_id && sound_id !== 'original') postInfo.music_id = sound_id

  // Only sent when disclosed. TikTok rejects branded content that is visible
  // only to the creator, so that combination is refused here with a reason
  // rather than passed on to come back as an opaque API error.
  if (brand_content_toggle || brand_organic_toggle) {
    if (brand_content_toggle && effectivePrivacy === 'SELF_ONLY') {
      return NextResponse.json({
        error: 'Branded content cannot be visible to only you. Choose a different audience.',
        code:  'branded_self_only',
      }, { status: 400 })
    }
    postInfo.brand_content_toggle = !!brand_content_toggle
    postInfo.brand_organic_toggle = !!brand_organic_toggle
  }

  // FILE_UPLOAD: client will PUT the blob directly to TikTok's upload URL
  // No domain verification needed — avoids PULL_FROM_URL domain issues entirely
  // Two different TikTok endpoints. Direct Post publishes; inbox upload hands
  // the file to the creator's drafts. Both need video.upload, which we hold.
  const toInbox = destination === 'inbox'
  const initUrl = toInbox
    ? 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/'
    : 'https://open.tiktokapis.com/v2/post/publish/video/init/'

  const initRes = await fetch(initUrl, {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${auth.token}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify({
      // The inbox endpoint takes no post_info at all. Caption, privacy and
      // sound are chosen by the creator inside the TikTok app, so sending them
      // here would be ignored at best and rejected at worst.
      ...(toInbox ? {} : { post_info: postInfo }),
      source_info: {
        source:             'FILE_UPLOAD',
        video_size:         video_size,
        // One piece up to 64 MB, 10 MB pieces above that (lib/tiktok-chunks.ts).
        ...plan,
      },
    }),
  })

  const initData = await initRes.json().catch(() => ({}))

  if (!initRes.ok) {
    const errCode = initData?.error?.code    || 'unknown'
    const errMsg  = initData?.error?.message || `TikTok init error ${initRes.status}`
    console.error('[tiktok/init-upload]', errCode, errMsg, JSON.stringify(initData))

    // TikTok has two separate gates and they are easy to confuse. Production
    // access lets an app call the Content Posting API at all; the content
    // sharing audit is what allows a *public* direct post. Until the audit
    // passes, an unaudited client may only direct-post to a private account.
    //
    // The raw code reads like the integration is broken. It is not — the video,
    // the token and the upload are all fine, and sending to drafts is
    // unaffected because the creator completes that post themselves in the app.
    if (errCode === 'unaudited_client_can_only_post_to_private_accounts') {
      return NextResponse.json({
        error:
          'TikTok will not let SocialMate post publicly yet. Our app is pending ' +
          "TikTok's content sharing audit, and until it passes, direct posts can " +
          'only go to a private TikTok account. Two ways through: set your TikTok ' +
          'account back to private and post again, or use Send to TikTok drafts ' +
          'and finish it in the TikTok app, which is not affected by this.',
        code: errCode,
        remedy: 'drafts_or_private',
      }, { status: 502 })
    }

    // In the creator's terms; the code still goes to Studio for the funnel.
    return NextResponse.json({ error: friendlyTiktokError(errCode, errMsg, 'now'), code: errCode }, { status: 502 })
  }

  const { publish_id, upload_url } = initData?.data ?? {}
  if (!upload_url) return NextResponse.json({ error: 'No upload URL from TikTok', code: 'no_upload_url' }, { status: 502 })

  return NextResponse.json({
    upload_url, publish_id, open_id: auth.openId, full_caption: fullCaption,
    destination: toInbox ? 'inbox' : 'direct',
    // Studio PUTs the file in exactly these pieces.
    chunk_size: plan.chunk_size, total_chunk_count: plan.total_chunk_count,
  })
}
