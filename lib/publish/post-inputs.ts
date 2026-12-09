import type { SupabaseClient } from '@supabase/supabase-js'
import { parseYouTubePrivacy, youtubeDetailsOf, youtubePrivacyOf, type YouTubePrivacy } from '@/lib/youtube'
import type { PublishOptions } from '@/lib/publish'

/**
 * What a saved post hands publishToAll besides its text. The scheduled
 * publish, Retry and the admin rescue all read a post through these, so they
 * can't drift apart (Nov 28, 2026).
 *
 * Retry and the rescue used to pass no media at all, so retrying a failed post
 * sent its text without the picture or video it was written with, and a
 * YouTube post, which needs a video, could never succeed on a retry.
 */

/** The post's attached media that can be published: links, not "Photo by" credit lines. */
export function postMediaUrls(mediaUrls: unknown): string[] {
  return Array.isArray(mediaUrls)
    ? mediaUrls.filter((u): u is string => typeof u === 'string' && u.startsWith('http') && !u.startsWith('Photo by'))
    : []
}

/** A saved media list without one file, and without the "Photo by" line that credits it. */
export function withoutMediaFile(mediaUrls: string[], file: string): string[] {
  const at = mediaUrls.indexOf(file)
  if (at < 0) return mediaUrls
  const credit = mediaUrls[at + 1]?.startsWith('Photo by') ? 1 : 0
  return [...mediaUrls.slice(0, at), ...mediaUrls.slice(at + 1 + credit)]
}

type PostForOptions = {
  platforms?: string[] | null
  metadata?: unknown
  recurrence_parent_id?: string | null
}

/**
 * The per-post choices for publishToAll. A repeat of a recurring post is a
 * copy the publish job makes without the original's metadata, so its YouTube
 * choices are read from the first post in the series.
 */
export async function publishOptionsFor(db: SupabaseClient, post: PostForOptions): Promise<PublishOptions> {
  if (!Array.isArray(post.platforms) || !post.platforms.includes('youtube')) return {}

  const meta = post.metadata && typeof post.metadata === 'object'
    ? (post.metadata as Record<string, unknown>)
    : null
  const own = parseYouTubePrivacy(meta?.youtube_privacy)
  if (own) return youtubeOptions(own, meta)

  if (post.recurrence_parent_id) {
    const { data, error } = await db
      .from('posts')
      .select('metadata')
      .eq('id', post.recurrence_parent_id)
      .maybeSingle()
    if (error) console.warn('[publish] series YouTube choices lookup failed:', error.message)
    return youtubeOptions(youtubePrivacyOf(data?.metadata), data?.metadata)
  }

  return youtubeOptions(youtubePrivacyOf(meta), meta)
}

function youtubeOptions(privacy: YouTubePrivacy, metadata: unknown): PublishOptions {
  const details = youtubeDetailsOf(metadata)
  return Object.keys(details).length > 0 ? { youtubePrivacy: privacy, youtubeDetails: details } : { youtubePrivacy: privacy }
}
