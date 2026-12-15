/**
 * TikTok Studio's "Also post to YouTube Shorts": one video, two platforms.
 *
 * Studio used to post to TikTok only, so a creator who wanted the same video
 * on YouTube Shorts uploaded it a second time in Compose. That second upload
 * is the whole case for a scheduler over TikTok's own app (a Reddit thread,
 * Dec 15, 2026), so Studio now sends the video it just gave TikTok to
 * /api/posts/create as a YouTube post, with the same time.
 *
 * The YouTube half is an ordinary post: the route checks the plan's YouTube
 * limits (lib/youtube-limits.ts), the title and description, and the
 * connection, exactly as it does for Compose. Nothing here goes around it.
 */

// Same number as MEDIA_MAX_BYTES in lib/media-upload.ts (a test holds them
// equal); not imported, so the script tests can load this file on its own.
const MEDIA_MAX_BYTES = 50 * 1024 * 1024

/** Formats our YouTube publisher sends (lib/publish/youtube.ts takes what storage serves). */
const YOUTUBE_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']

/** YouTube files a vertical or square video of up to 3 minutes as a Short. */
export const SHORTS_MAX_SECONDS = 180

/** Why this video can't also go to YouTube, or null. */
export function youtubeCrossPostProblem(video: { size: number; type: string }): string | null {
  if (video.size > MEDIA_MAX_BYTES) {
    return `YouTube uploads are limited to ${MEDIA_MAX_BYTES / 1024 / 1024} MB here, and this video is ${(video.size / 1024 / 1024).toFixed(0)} MB.`
  }
  const type = video.type === 'video/mov' ? 'video/quicktime' : video.type
  if (!YOUTUBE_VIDEO_TYPES.includes(type)) return 'YouTube needs an MP4, MOV or WebM video.'
  return null
}

/** The post's text on YouTube: the caption, then the hashtags, as on TikTok. */
export function youtubeTextFrom(caption: string, hashtags: string[]): string {
  const tags = hashtags
    .map(h => h.trim().replace(/^#+/, ''))
    .filter(Boolean)
    .map(h => `#${h}`)
    .join(' ')
  return [caption.trim(), tags].filter(Boolean).join('\n\n')
}

/** A file name YouTube's upload and our storage both accept. */
export function youtubeFileName(type: string): string {
  if (type === 'video/quicktime' || type === 'video/mov') return 'video.mov'
  if (type === 'video/webm') return 'video.webm'
  return 'video.mp4'
}

export type YouTubeCrossPost = {
  privacy: 'public' | 'unlisted' | 'private'
  title: string
  madeForKids: boolean | null
}

/**
 * The body for /api/posts/create. scheduledAtIso is null for Post now, which
 * the route publishes at once; a time schedules it like any Compose post.
 */
export function youtubePostBody(input: {
  caption: string
  hashtags: string[]
  videoUrl: string
  scheduledAtIso: string | null
  workspaceId: string | null
  youtube: YouTubeCrossPost
}): Record<string, unknown> {
  const text = youtubeTextFrom(input.caption, input.hashtags)
  return {
    // The route needs text; a video with no caption is described by its title.
    content: text || input.youtube.title.trim() || 'New video',
    platforms: ['youtube'],
    mediaUrls: [input.videoUrl],
    ...(input.scheduledAtIso && { scheduledAt: input.scheduledAtIso }),
    ...(input.workspaceId && { workspaceId: input.workspaceId }),
    youtubePrivacy: input.youtube.privacy,
    youtubeTitle: input.youtube.title,
    youtubeMadeForKids: input.youtube.madeForKids,
  }
}
