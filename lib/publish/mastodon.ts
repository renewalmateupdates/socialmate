import { PLATFORM_TEXT_LIMITS } from '@/lib/post-length'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { VIDEO_WAIT_MS, VideoStillProcessing, fetchVideo, firstVideo, sleep } from './video'


const MAX_MASTODON_LENGTH = PLATFORM_TEXT_LIMITS.mastodon
const MEDIA_POLL_MS = 2_000
/** An image or GIF is usually ready at once; give a slow instance a moment. */
const IMAGE_WAIT_MS = 10_000

/**
 * Uploads one file and returns its id once a post can name it. POST
 * /api/v2/media answers 202 while a video or GIF is still processing, a post
 * that names it then is refused, and GET /api/v1/media/:id answers 206 until it
 * is done (docs.joinmastodon.org/methods/media). Throws VideoStillProcessing at
 * the deadline.
 */
export async function uploadMastodonMedia(
  instance: string, token: string, file: Blob, name: string, deadline: number, pollMs = MEDIA_POLL_MS,
): Promise<string> {
  const form = new FormData()
  form.append('file', file, name)
  const res = await fetch(`https://${instance}/api/v2/media`, {
    method:  'POST',
    headers: { Authorization: `Bearer ${token}` },
    body:    form,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`Mastodon would not take the file: ${err.error || `HTTP ${res.status}`}`)
  }
  const { id } = await res.json()
  if (!id) throw new Error('Mastodon returned no id for the file.')

  let ready = res.status !== 202
  while (!ready) {
    if (Date.now() + pollMs > deadline) throw new VideoStillProcessing('Mastodon')
    await sleep(pollMs)
    const check = await fetch(`https://${instance}/api/v1/media/${id}`, { headers: { Authorization: `Bearer ${token}` } })
    if (check.status === 200) ready = true
    // 422 is a failed conversion and 404 a lost upload; anything else
    // (206, a rate limit, a busy server) means ask again.
    else if (check.status === 422 || check.status === 404) throw new Error(`Mastodon could not process this file (HTTP ${check.status}).`)
  }
  return id
}

export async function publishToMastodon(
  userId:       string,
  content:      string,
  workspaceId?: string | null,
  accountId?:   string,
  mediaUrls?:   string[],
  replyToId?:   string,
): Promise<string> {
  // Enforce 500 character limit (Mastodon default; some instances allow more)
  if (content.length > MAX_MASTODON_LENGTH) {
    throw new Error(`Post exceeds Mastodon's ${MAX_MASTODON_LENGTH} character limit (${content.length} chars). Please shorten your post.`)
  }

  // Build workspace-scoped query — personal accounts have workspace_id = null
  let query = getSupabaseAdmin()
    .from('connected_accounts')
    .select('access_token, platform_user_id')
    .eq('user_id', userId)
    .eq('platform', 'mastodon')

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
    throw new Error('No Mastodon account connected. Go to Accounts to connect your Mastodon account.')
  }

  // platform_user_id is stored as "userId@instance"
  const parts    = account.platform_user_id.split('@')
  const instance = parts.slice(1).join('@')

  if (!instance) {
    throw new Error('Could not determine Mastodon instance. Please reconnect your account.')
  }

  // Upload media attachments first if present
  const mediaIds: string[] = []
  const videoUrl = firstVideo(mediaUrls)

  if (videoUrl) {
    // The video is the post (Mastodon does not mix it with images), so a
    // failure here fails the post rather than sending the text alone.
    const video = await fetchVideo(videoUrl)
    const ext   = video.contentType === 'video/quicktime' ? 'mov' : video.contentType === 'video/webm' ? 'webm' : 'mp4'
    mediaIds.push(await uploadMastodonMedia(
      instance, account.access_token, new Blob([video.bytes], { type: video.contentType }), `video.${ext}`, Date.now() + VIDEO_WAIT_MS,
    ))
  } else if (mediaUrls && mediaUrls.length > 0) {
    for (const url of mediaUrls.slice(0, 4)) {
      try {
        const mediaFetch  = await fetch(url)
        if (!mediaFetch.ok) throw new Error(`could not read the file (HTTP ${mediaFetch.status})`)
        const buffer      = await mediaFetch.arrayBuffer()
        const contentType = mediaFetch.headers.get('content-type') || 'image/jpeg'
        const ext         = contentType.split('/')[1]?.split(';')[0] || 'jpg'

        mediaIds.push(await uploadMastodonMedia(
          instance, account.access_token, new Blob([buffer], { type: contentType }), `media.${ext}`, Date.now() + IMAGE_WAIT_MS,
        ))
      } catch (err) {
        if (err instanceof VideoStillProcessing) throw err
        console.warn('[Mastodon] Failed to upload media:', err)
      }
    }
  }

  const res = await fetch(`https://${instance}/api/v1/statuses`, {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${account.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status:     content,
      visibility: 'public',
      ...(mediaIds.length > 0 ? { media_ids: mediaIds } : {}),
      ...(replyToId ? { in_reply_to_id: replyToId } : {}),
    }),
  })

  if (!res.ok) {
    const err    = await res.json().catch(() => ({}))
    const detail = err.error || `HTTP ${res.status}`
    console.error(`[Mastodon] Post failed on instance ${instance}:`, err)

    if (res.status === 401) {
      throw new Error('Mastodon: Token expired or revoked. Please reconnect your Mastodon account.')
    }
    if (res.status === 422 && err.error?.includes('characters')) {
      throw new Error(`Mastodon: Your instance has a shorter character limit than ${MAX_MASTODON_LENGTH}. Please shorten your post.`)
    }
    if (res.status === 429) {
      throw new Error('Mastodon: Rate limit hit. Please wait a few minutes and try again.')
    }
    throw new Error(`Mastodon post failed on ${instance}: ${detail}`)
  }

  const data = await res.json()
  console.log(`[Mastodon] Published post ${data.id} on ${instance}`)
  return data.id
}
