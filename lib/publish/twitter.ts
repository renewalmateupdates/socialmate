import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { resolveWorkspacePlan } from '@/lib/plan'
import { giveBoosterPostBack, takeBoosterPost } from '@/lib/x-booster'
import { X_NEEDS_PRO_OR_BOOSTER } from '@/lib/x-posting'
import { RetryablePublishError } from './retry'
import { VIDEO_WAIT_MS, VideoStillProcessing, fetchVideo, firstVideo, sleep, type FetchedVideo } from './video'

// X (Twitter) API v2
// Required env vars: TWITTER_CLIENT_ID, TWITTER_CLIENT_SECRET
// Free tier: 1500 tweets/month per app (write) — enforced at quota level in WorkspaceContext

const MAX_TWEET_LENGTH = 280

/** Whether a stored OAuth scope string includes X's media upload permission. */
export function hasMediaScope(scope: string | null | undefined): boolean {
  return (scope ?? '').split(/\s+/).includes('media.write')
}

/**
 * Uploads one image through X's v2 endpoint and returns its media id.
 *
 * Until Nov 2026 this called the v1.1 endpoint (upload.twitter.com), which
 * does not take OAuth 2.0 user tokens: every upload failed, the failure was
 * swallowed, and X posts went out without their image. On Nov 11 the five most
 * recent X posts with an image attached showed none on X. The v2 endpoint
 * needs the media.write scope (docs.x.com/x-api/media/upload-media).
 */
/** X's chunk size: the docs ask for 5 MB or less per segment (server max 8 MB). */
export const X_VIDEO_CHUNK_BYTES = 4 * 1024 * 1024

async function xJson(res: Response, step: string): Promise<Record<string, unknown>> {
  const text = await res.text().catch(() => '')
  let body: Record<string, unknown> = {}
  try { body = text ? JSON.parse(text) : {} } catch { body = {} }
  if (!res.ok) {
    const errs = body.errors as { message?: string }[] | undefined
    const detail = (body.detail as string) || errs?.[0]?.message || (body.title as string) || `HTTP ${res.status}`
    throw Object.assign(new Error(`X video ${step} failed: ${detail}`), { status: res.status })
  }
  return body
}

type XProcessing = { state?: string; check_after_secs?: number; error?: { message?: string } }

function processingOf(body: Record<string, unknown>): XProcessing | undefined {
  const data = body.data as Record<string, unknown> | undefined
  return (data?.processing_info ?? body.processing_info) as XProcessing | undefined
}

/**
 * Uploads a video with X's chunked v2 upload (initialize, append, finalize),
 * then waits for X to finish processing it, which X requires before the post
 * can use it (docs.x.com/x-api/media/quickstart/media-upload-chunked).
 * Returns the media id, or throws VideoStillProcessing at the deadline.
 */
export async function uploadXVideo(accessToken: string, video: FetchedVideo, deadline: number): Promise<string> {
  const auth = { Authorization: `Bearer ${accessToken}` }
  const init = await xJson(await fetch('https://api.x.com/2/media/upload/initialize', {
    method:  'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body:    JSON.stringify({
      media_type:     video.contentType,
      total_bytes:    video.bytes.byteLength,
      media_category: 'tweet_video',
    }),
  }), 'initialize')
  const initData = init.data as Record<string, unknown> | undefined
  const id = String(initData?.id ?? init.id ?? init.media_id_string ?? '')
  if (!id) throw new Error('X video initialize returned no media id')

  for (let start = 0, segment = 0; start < video.bytes.byteLength; start += X_VIDEO_CHUNK_BYTES, segment++) {
    const form = new FormData()
    form.append('segment_index', String(segment))
    form.append('media', new Blob([video.bytes.subarray(start, start + X_VIDEO_CHUNK_BYTES)], { type: video.contentType }), 'chunk')
    await xJson(await fetch(`https://api.x.com/2/media/upload/${id}/append`, {
      method: 'POST', headers: auth, body: form,
    }), `append ${segment}`)
  }

  const fin = await xJson(await fetch(`https://api.x.com/2/media/upload/${id}/finalize`, {
    method: 'POST', headers: auth,
  }), 'finalize')

  let processing = processingOf(fin)
  while (processing && processing.state !== 'succeeded') {
    if (processing.state === 'failed') {
      throw new Error(`X could not process this video: ${processing.error?.message ?? 'no reason given'}`)
    }
    const wait = Math.max(1, Number(processing.check_after_secs) || 2) * 1000
    if (Date.now() + wait > deadline) throw new VideoStillProcessing('X')
    await sleep(wait)
    processing = processingOf(await xJson(await fetch(
      `https://api.x.com/2/media/upload?command=STATUS&media_id=${encodeURIComponent(id)}`,
      { headers: auth },
    ), 'status'))
  }
  return id
}

async function uploadXImage(accessToken: string, imageUrl: string): Promise<string> {
  const imgRes = await fetch(imageUrl)
  if (!imgRes.ok) throw new Error(`could not fetch the image (HTTP ${imgRes.status})`)
  const bytes = await imgRes.arrayBuffer()
  const contentType = imgRes.headers.get('content-type') || 'image/jpeg'
  const isGif = /gif/i.test(contentType) || /\.gif$/i.test(imageUrl.split('?')[0])

  const form = new FormData()
  form.append('media', new Blob([bytes], { type: contentType }), isGif ? 'image.gif' : 'image')
  form.append('media_category', isGif ? 'tweet_gif' : 'tweet_image')

  const res = await fetch('https://api.x.com/2/media/upload', {
    method:  'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body:    form,
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    const detail = body?.detail || body?.errors?.[0]?.message || body?.title || `HTTP ${res.status}`
    throw Object.assign(new Error(`X media upload failed: ${detail}`), { status: res.status })
  }
  const id = body?.data?.id
  if (!id) throw new Error('X media upload returned no media id')
  return String(id)
}

export async function refreshTwitterToken(
  refreshToken: string,
  accountId: string
): Promise<string> {
  const res = await fetch('https://api.twitter.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(
        `${process.env.TWITTER_CLIENT_ID}:${process.env.TWITTER_CLIENT_SECRET}`
      ).toString('base64')}`,
    },
    body: new URLSearchParams({
      grant_type:    'refresh_token',
      refresh_token: refreshToken,
      client_id:     process.env.TWITTER_CLIENT_ID!,
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`Twitter token refresh failed: ${err.error_description || res.status}`)
  }

  const { access_token, refresh_token: new_refresh_token, expires_in } = await res.json()
  const expires_at = expires_in
    ? new Date(Date.now() + expires_in * 1000).toISOString()
    : null

  // Persist refreshed tokens
  await getSupabaseAdmin()
    .from('connected_accounts')
    .update({
      access_token,
      refresh_token: new_refresh_token || refreshToken,
      ...(expires_at ? { expires_at } : {}),
    })
    .eq('id', accountId)

  return access_token
}

export async function publishToTwitter(
  userId:       string,
  content:      string,
  workspaceId?: string | null,
  accountId?:   string,
  mediaUrls?:   string[],
  replyToId?:   string,
): Promise<string> {
  // Feature kill switch — check admin flags table
  const { data: flags } = await getSupabaseAdmin()
    .from('feature_flags')
    .select('enabled')
    .eq('flag', 'twitter_posting')
    .maybeSingle()

  if (flags && flags.enabled === false) {
    throw new Error('X posting is temporarily paused. Please try again later.')
  }

  // Fetch connected account
  let query = getSupabaseAdmin()
    .from('connected_accounts')
    .select('id, access_token, refresh_token, platform_user_id, account_name, expires_at, scope')
    .eq('user_id', userId)
    .eq('platform', 'twitter')

  if (accountId) {
    query = query.eq('id', accountId)
  } else if (workspaceId) {
    query = query.eq('workspace_id', workspaceId)
  } else {
    query = query.is('workspace_id', null)
  }

  const { data: account, error: accountError } = await query
    .order('created_at', { ascending: true }) // the default account (lib/post-accounts.ts)
    .limit(1)
    .maybeSingle()

  if (accountError || !account) {
    throw new Error('No X account connected. Go to Accounts to connect your X account.')
  }

  const paidWithBooster = await spendXAllowance(userId, workspaceId)
  try {
    return await sendTweet(account, content, mediaUrls, replyToId)
  } catch (err) {
    // Nothing went out, so the booster post is not spent. A retry takes one again.
    if (paidWithBooster) await giveBoosterPostBack(getSupabaseAdmin(), userId)
    throw err
  }
}

/**
 * Counts this post against the month's X allowance, or takes one X Booster
 * post for it, and throws when there is neither. True when a booster paid.
 */
async function spendXAllowance(userId: string, workspaceId?: string | null): Promise<boolean> {
  // ─── Admin bypass ─────────────────────────────────────────────────────────
  const { data: authUser } = await getSupabaseAdmin().auth.admin.getUserById(userId)
  const ADMIN_EMAIL = 'socialmatehq@gmail.com'
  if (authUser?.user?.email === ADMIN_EMAIL) return false // no X quota restrictions

  // ─── Per-workspace X quota enforcement ──────────────────────────────────
  // Free tier API cap: 1,500 tweets/month per app (write).
  // Per-workspace monthly limits:
  //   Free → 0 (X bills us for every post; Free posts to X with an X Booster pack)
  //   Pro  → 150 · Agency → 400
  // Keep this comment and the constant below in step — a stale copy of these
  // numbers here is where the wrong figures on /settings and /support came from.
  const TWITTER_QUOTA: Record<string, number> = { free: 0, pro: 150, agency: 400 }

  // Resolved through lib/plan.ts so a paying subscriber is not read as free.
  // Free is 0 tweets a month, so the drift between workspaces.plan and
  // user_settings.plan did not merely under-serve Pro subscribers here — it
  // blocked X posting for them outright.
  const plan = await resolveWorkspacePlan(getSupabaseAdmin(), userId, workspaceId ?? null)
  const monthlyLimit = TWITTER_QUOTA[plan] ?? TWITTER_QUOTA.free

  // Count tweets published this calendar month
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)

  let tweetCountQuery = getSupabaseAdmin()
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .contains('platforms', ['twitter'])
    .eq('status', 'published')
    .gte('published_at', monthStart.toISOString())

  if (workspaceId) {
    tweetCountQuery = tweetCountQuery.eq('workspace_id', workspaceId)
  }

  const { count: tweetCount } = await tweetCountQuery

  if ((tweetCount ?? 0) < monthlyLimit) return false

  // Base quota exhausted — an X Booster post pays for it instead
  if (await takeBoosterPost(getSupabaseAdmin(), userId)) return true

  throw new Error(
    monthlyLimit === 0
      ? `${X_NEEDS_PRO_OR_BOOSTER} Get one in Settings > Plan.`
      : `You've reached your X posting limit for this month (${monthlyLimit} tweets). ` +
        `Upgrade your plan, purchase an X Booster pack, or wait until next month.`
  )
}

/** The stored connected_accounts columns sending needs. */
type XAccount = {
  id: string
  access_token: string
  refresh_token: string | null
  expires_at: string | null
  scope: string | null
}

async function sendTweet(account: XAccount, content: string, mediaUrls?: string[], replyToId?: string): Promise<string> {
  // Enforce character limit (unicode-safe)
  const tweetText = content.length > MAX_TWEET_LENGTH
    ? content.slice(0, MAX_TWEET_LENGTH - 1) + '…'
    : content

  // Refresh token if expired or expiring within 5 minutes.
  // Also refresh proactively if expires_at is null — means we don't know the expiry,
  // and Twitter OAuth2 tokens DO expire (~2h). Better to refresh than hit a silent 401.
  let accessToken = account.access_token
  const expiresAt = account.expires_at ? new Date(account.expires_at) : null
  const fiveMinFromNow = new Date(Date.now() + 5 * 60 * 1000)

  const shouldRefresh =
    account.refresh_token &&
    (expiresAt === null || expiresAt < fiveMinFromNow)

  // Tracks whether the proactive refresh actually produced a usable token, so
  // the 401 retry below can still fire when it did not.
  let refreshSucceeded = false

  if (shouldRefresh) {
    try {
      accessToken = await refreshTwitterToken(account.refresh_token!, account.id)
      refreshSucceeded = true
    } catch (e) {
      // X refresh tokens are single-use and rotate on every exchange, and
      // Inngest publishes up to 5 posts concurrently. When two posts fire at
      // the same second they both read the same refresh_token; the first
      // rotates it and the second's exchange is rejected. Retrying with our
      // now-stale access token just produces a 401 and the user is told to
      // reconnect an account that is working perfectly.
      //
      // The row was already updated by whichever call won, so re-read it and
      // use that token. Same fix as PR #382 for Bluesky, which had the identical
      // race and the identical symptom.
      console.warn('[Twitter] Proactive token refresh failed, re-reading row for a fresher token:', e)
      const { data: fresh } = await getSupabaseAdmin()
        .from('connected_accounts')
        .select('access_token, expires_at')
        .eq('id', account.id)
        .maybeSingle()

      if (fresh?.access_token && fresh.access_token !== account.access_token) {
        console.log('[Twitter] Using token refreshed by a concurrent publish')
        accessToken = fresh.access_token
        refreshSucceeded = true
      }
    }
  }

  // A video, or up to 4 images: X does not mix the two in one post, so a
  // video wins and the images are left off.
  const mediaIds: string[] = []
  const videoUrl = firstVideo(mediaUrls)
  const imageUrls = videoUrl ? [] : (mediaUrls || []).filter(u =>
    /\.(jpg|jpeg|png|gif|webp)$/i.test(u.split('?')[0])
  ).slice(0, 4) // X allows max 4 images

  if (videoUrl || imageUrls.length > 0) {
    // Accounts connected before Nov 2026 were never asked for media.write,
    // and X refuses the upload without it. Say so rather than posting the
    // text alone, which is what every image post to X quietly did until then.
    if (!hasMediaScope(account.scope)) {
      throw new Error(
        `X needs one more permission to post ${videoUrl ? 'videos' : 'images'}. Reconnect X on the Accounts page, then retry this post.`
      )
    }
  }

  if (videoUrl) {
    try {
      mediaIds.push(await uploadXVideo(accessToken, await fetchVideo(videoUrl), Date.now() + VIDEO_WAIT_MS))
    } catch (e) {
      const status = (e as { status?: number }).status
      if (status === 401) throw new Error('X token expired. Please reconnect your X account in Accounts → X.')
      if (status === 403) throw new Error('X refused the video upload. Reconnect X on the Accounts page, then retry this post.')
      // Unlike an image, a video is the post: going out as text alone would
      // not be the post the creator wrote. Fail it with the reason.
      throw e
    }
  }

  if (imageUrls.length > 0) {
    for (const imageUrl of imageUrls) {
      try {
        mediaIds.push(await uploadXImage(accessToken, imageUrl))
      } catch (e) {
        const status = (e as { status?: number }).status
        if (status === 401) throw new Error('X token expired. Please reconnect your X account in Accounts → X.')
        if (status === 403) {
          throw new Error('X refused the image upload. Reconnect X on the Accounts page, then retry this post.')
        }
        // Anything else (too big, unreadable): post without that image, as
        // the other platforms do, and leave a trace.
        console.warn('[Twitter] Image upload failed:', imageUrl, e instanceof Error ? e.message : e)
      }
    }
  }

  // Post the tweet
  const tweetBody: Record<string, unknown> = { text: tweetText }
  if (mediaIds.length > 0) {
    tweetBody.media = { media_ids: mediaIds }
  }
  if (replyToId) {
    tweetBody.reply = { in_reply_to_tweet_id: replyToId }
  }

  const res = await fetch('https://api.twitter.com/2/tweets', {
    method: 'POST',
    headers: {
      Authorization:  `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(tweetBody),
  })

  // Was `!shouldRefresh`, which skipped the retry precisely when a proactive
  // refresh had been attempted and failed -- the case most in need of it.
  if (!res.ok && res.status === 401 && account.refresh_token && !refreshSucceeded) {
    // Token was not refreshed above (had a valid-looking expiry) but got 401 anyway.
    // Attempt one token refresh and retry the post.
    try {
      accessToken = await refreshTwitterToken(account.refresh_token, account.id)
      const retryRes = await fetch('https://api.twitter.com/2/tweets', {
        method: 'POST',
        headers: {
          Authorization:  `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(tweetBody),
      })
      if (retryRes.ok) {
        const { data } = await retryRes.json()
        console.log(`[Twitter] Published tweet (after token retry): ${data.id}`)
        return data.id
      }
    } catch {
      // Refresh+retry also failed — fall through to the normal error handling
    }
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    console.error('[Twitter] Post failed:', JSON.stringify(err))

    if (res.status === 401) {
      throw new Error('X token expired. Please reconnect your X account in Accounts → X.')
    }
    if (res.status === 403) {
      const detail = err?.detail || err?.errors?.[0]?.message || ''
      if (detail.toLowerCase().includes('duplicate')) {
        throw new Error('X rejected this post as a duplicate. Please change the text slightly.')
      }
      // Surface the actual Twitter error so it appears in the failure log
      const twitterMsg = detail || `${err?.title || 'unknown'} (type: ${err?.type || 'unknown'})`
      throw new Error(
        `X API 403: ${twitterMsg}. ` +
        `Fix: go to developer.twitter.com → your app → Settings → "Read and Write" permissions, ` +
        `then users must reconnect their X account.`
      )
    }
    if (res.status === 429) {
      throw new RetryablePublishError(
        'X rate limit reached. The post will be retried automatically.'
      )
    }

    const detail = err?.detail || err?.errors?.[0]?.message || `HTTP ${res.status}`

    // "credits depleted" is X's app-level write budget, not ours and not this
    // user's quota — which is why it lands between two successful posts on the
    // same account minutes apart. Nothing in SocialMate can fix it and there is
    // nothing for the user to do, so say that plainly instead of showing them a
    // raw API string that reads like they ran out of AI credits.
    if (/credits? depleted|usage ?cap/i.test(detail)) {
      throw new RetryablePublishError(
        'X is temporarily refusing new posts from SocialMate (API write credits ' +
        'exhausted on their side). This is not your account or your plan — the ' +
        'post will be retried automatically.'
      )
    }

    // Upstream is broken rather than refusing: worth another attempt.
    if (res.status >= 500) {
      throw new RetryablePublishError(`X is having problems (HTTP ${res.status}). Retrying automatically.`)
    }

    throw new Error(`X post failed: ${detail}`)
  }

  const { data } = await res.json()
  console.log(`[Twitter] Published tweet: ${data.id}`)
  return data.id
}

/*
 * ─── X (TWITTER) API SETUP ─────────────────────────────────────────────────
 *
 * 1. Create app at https://developer.twitter.com/en/portal/projects-and-apps
 * 2. Enable OAuth 2.0 with PKCE
 * 3. Set Type of App: "Web App, Automated App or Bot"
 * 4. Add callback URL: https://socialmate.studio/api/accounts/twitter/callback
 * 5. Add required scopes: tweet.read tweet.write users.read offline.access media.write (images, Nov 2026)
 * 6. Save Client ID + Client Secret to env vars:
 *    TWITTER_CLIENT_ID=...
 *    TWITTER_CLIENT_SECRET=...
 *
 * API Tier:
 * - Free tier: 1,500 tweets/month per app (write-only)
 * - Basic ($100/month): 10,000 tweets/month
 * - Enforce per-workspace quota in the app (see WorkspaceContext) to stay within free tier
 *
 * ───────────────────────────────────────────────────────────────────────────
 */
