import type { SupabaseClient } from '@supabase/supabase-js'
import { parseYouTubePrivacy, youtubeDetailsOf, youtubePrivacyOf, type YouTubePrivacy } from '@/lib/youtube'
import type { PublishOptions } from '@/lib/publish'
import { accountIdsFor, accountPicksOf, type AccountsOf } from '@/lib/post-accounts'
import { isPublicUrl } from '@/lib/public-host'

/**
 * What a saved post hands publishToAll besides its text. The scheduled
 * publish, Retry and the admin rescue all read a post through these, so they
 * can't drift apart (Nov 28, 2026).
 *
 * Retry and the rescue used to pass no media at all, so retrying a failed post
 * sent its text without the picture or video it was written with, and a
 * YouTube post, which needs a video, could never succeed on a retry.
 */

/**
 * The post's attached media that can be published: public links, not "Photo by"
 * credit lines. Our server fetches these to hand them to a platform, so a link
 * to a private address is dropped here, the one place every publish path reads.
 */
export function postMediaUrls(mediaUrls: unknown): string[] {
  return Array.isArray(mediaUrls) ? mediaUrls.filter(isPublicUrl) : []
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
 * The per-post choices for publishToAll: the account picked for each platform
 * and, for YouTube, who can watch and its details. A repeat of a recurring post
 * is a copy the publish job makes without the original's metadata, so what it
 * lacks is read from the first post in the series. `scope` is whose accounts
 * the post goes out from (accountScopeFor).
 */
export async function publishOptionsFor(db: SupabaseClient, post: PostForOptions, scope: AccountsOf): Promise<PublishOptions> {
  const platforms = Array.isArray(post.platforms) ? post.platforms : []
  const meta = post.metadata && typeof post.metadata === 'object'
    ? (post.metadata as Record<string, unknown>)
    : null
  const youtube = platforms.includes('youtube')
  let choices: unknown = meta
  let picks = accountPicksOf(meta)

  const needsChoices = youtube && !parseYouTubePrivacy(meta?.youtube_privacy)
  const needsPicks   = Object.keys(picks).length === 0
  if (post.recurrence_parent_id && (needsChoices || needsPicks)) {
    const { data, error } = await db
      .from('posts')
      .select('metadata')
      .eq('id', post.recurrence_parent_id)
      .maybeSingle()
    if (error) console.warn('[publish] series choices lookup failed:', error.message)
    if (needsChoices) choices = data?.metadata
    if (needsPicks) picks = accountPicksOf(data?.metadata)
  }

  const out: PublishOptions = youtube ? youtubeOptions(youtubePrivacyOf(choices), choices) : {}
  const { ids, gone } = await accountIdsFor(
    db, scope, Object.fromEntries(Object.entries(picks).filter(([platform]) => platforms.includes(platform))),
  )
  if (Object.keys(ids).length > 0) out.accountIds = ids
  if (gone.length > 0) out.accountsGone = gone
  return out
}

function youtubeOptions(privacy: YouTubePrivacy, metadata: unknown): PublishOptions {
  const details = youtubeDetailsOf(metadata)
  return Object.keys(details).length > 0 ? { youtubePrivacy: privacy, youtubeDetails: details } : { youtubePrivacy: privacy }
}
