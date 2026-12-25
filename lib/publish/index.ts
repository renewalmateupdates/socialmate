import { publishToDiscord }   from './discord'
import { publishToBluesky }   from './bluesky'
import { publishToTelegram }  from './telegram'
import { publishToMastodon }  from './mastodon'
import { publishToYouTube }   from './youtube'
import { publishToLinkedIn }  from './linkedin'
import { publishToPinterest } from './pinterest'
import { publishToTwitter }   from './twitter'
import { publishToInstagram } from './instagram'
import { publishToFacebook }  from './facebook'
import { publishToThreads }   from './threads'
import { withinLimit } from './http'
import { isRetryablePublishError, notConfirmed } from './retry'
import { accountGoneMessage } from '@/lib/post-accounts'
import { platformDisplayName } from '@/lib/connected-platforms'
import type { YouTubeDetails, YouTubePrivacy } from '@/lib/youtube'

/**
 * Per-post choices a platform needs beyond the text and media. Build it with
 * publishOptionsFor (lib/publish/post-inputs.ts) so every caller reads a post
 * the same way.
 */
export type PublishOptions = {
  /** Who can watch a YouTube upload: what the person picked in Compose. */
  youtubePrivacy?: YouTubePrivacy
  /** Their YouTube title and made-for-kids answer, when they gave one. */
  youtubeDetails?: YouTubeDetails
  /** The account picked for each platform when the post was saved (lib/post-accounts.ts). */
  accountIds?: Record<string, string>
  /** Platforms whose picked account was disconnected. They fail; another account is never used instead. */
  accountsGone?: string[]
  /**
   * Told each platform's post id the moment it lands, so that a publish cut off
   * partway never sends to that platform again (lib/publish/sent-ids.ts).
   */
  onSent?: (platform: string, postId: string) => Promise<void>
  /** Told right before the post itself leaves for a platform. */
  onStarting?: (platform: string) => Promise<void>
  /** Platforms a run that died had started on (lib/publish/claim.ts). They are not sent to again. */
  mayBeOut?: string[]
}

export type PublishResult = {
  platform:  string
  success:   boolean
  postId?:   string
  error?:    string
  /** Human-readable error suitable for displaying in the UI */
  userError?: string
  /**
   * The platform refused right now, not forever — a rate limit, an upstream 5xx,
   * X's "credits depleted". The caller may reschedule rather than burning the
   * post. Absent or false means the failure is the post's own fault and will
   * fail again identically.
   */
  retryable?: boolean
}

// destinations: map of platform → destination ID from post_destinations table
// e.g. { discord: 'uuid-of-destination', telegram: 'uuid-of-destination' }
// workspaceId: null for personal workspace accounts, UUID for client workspace accounts
// mediaUrls: optional array of public URLs to attach as images/videos
export async function publishToAll(
  userId:             string,
  platforms:          string[],
  content:            string,
  destinations:       Record<string, string> = {},
  workspaceId:        string | null = null,
  selectedAccountIds: Record<string, string> = {},
  mediaUrls:          string[] = [],
  options:            PublishOptions = {}
): Promise<PublishResult[]> {
  const media = mediaUrls.length > 0 ? mediaUrls : undefined
  const accountFor = (platform: string): string | undefined => selectedAccountIds[platform] || options.accountIds?.[platform]

  /** The new post's id, or null for a platform there is no publisher for. */
  const publishTo = async (platform: string): Promise<string | null> => {
    const destId = destinations[platform]
    switch (platform) {
      case 'discord':
        return publishToDiscord(userId, content, destId, media, workspaceId)
      case 'bluesky':
        // It answers { uri, cid }; the cid is only needed to reply to a post
        // (the thread builder).
        return (await publishToBluesky(userId, content, workspaceId, accountFor('bluesky'), media)).uri
      case 'telegram':
        return publishToTelegram(userId, content, destId, media, accountFor('telegram'), workspaceId)
      case 'mastodon':
        return publishToMastodon(userId, content, workspaceId, accountFor('mastodon'), media)
      case 'youtube':
        return publishToYouTube(userId, content, workspaceId, accountFor('youtube'), media, options.youtubePrivacy, options.youtubeDetails)
      case 'linkedin':
        return publishToLinkedIn(userId, content, workspaceId, accountFor('linkedin'), media)
      case 'pinterest':
        return publishToPinterest(userId, content, destId)
      case 'twitter':
        return publishToTwitter(userId, content, workspaceId, accountFor('twitter'), media)
      case 'instagram':
        return publishToInstagram(userId, content, workspaceId, accountFor('instagram'), media)
      case 'facebook':
        return publishToFacebook(userId, content, workspaceId, accountFor('facebook'), media)
      case 'threads':
        return publishToThreads(userId, content, workspaceId, accountFor('threads'), media)
      case 'tiktok':
        throw new Error('TikTok only supports video posts. Use Video Studio to upload and schedule a video.')
      default:
        return null
    }
  }

  const saving: (Promise<void> | undefined)[] = []
  const publishOne = async (platform: string): Promise<PublishResult> => {
    if (options.accountsGone?.includes(platform)) {
      const message = accountGoneMessage(platform)
      return { platform, success: false, error: message, userError: message }
    }
    if (options.mayBeOut?.includes(platform)) {
      const message = notConfirmed(platformDisplayName(platform))
      return { platform, success: false, error: message, userError: message }
    }
    try {
      const postId = await withinLimit(platformDisplayName(platform), async () => {
        const id = await publishTo(platform)
        // Written down even when it lands after its time was up.
        if (id) saving.push(options.onSent?.(platform, id))
        return id
      }, undefined, async () => { await options.onStarting?.(platform) })
      if (postId === null) {
        return {
          platform,
          success:   false,
          error:     `${platform} publishing is not yet available`,
          userError: `SocialMate can't post to ${platformDisplayName(platform)}. Remove it from this post.`,
        }
      }
      return { platform, success: true, postId }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      return {
        platform,
        success:   false,
        error:     message,
        userError: message,
        retryable: isRetryablePublishError(err),
      }
    }
  }

  // Every platform at the same time, each within its own limit, so one that is
  // slow or down never holds up the others. Posts without a video went one
  // platform at a time until Dec 24, 2026: a hang on the second kept the third
  // from ever being tried. Results keep the platforms' order.
  const results = await Promise.all(platforms.map(publishOne))
  await Promise.all(saving)
  return results
}
