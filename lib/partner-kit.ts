import { PLAN_POST_LIMITS, PLAN_TIKTOK_VIDEOS } from '@/lib/plan'
import { FREE_PLATFORM_NAMES } from '@/lib/site-facts'

const freeList = () => `${FREE_PLATFORM_NAMES.slice(0, -1).join(', ')} and ${FREE_PLATFORM_NAMES[FREE_PLATFORM_NAMES.length - 1]}`

/**
 * Posts a partner can copy, with their link already in them. Partners had a link and
 * nothing to say: by Jan 1, 2027 no sign-up had come through one.
 *
 * Every post says it is a partner link. The FTC wants that where people see it, and a
 * partner who copies ours should not have to know. Numbers come from the plan, so a
 * price or limit change can't leave an old claim in someone else's feed.
 */
export interface KitPost { id: string; for: string; text: string }

export function partnerPosts(link: string): KitPost[] {
  const posts = PLAN_POST_LIMITS.free
  return [
    { id: 'creator', for: 'TikTok and Shorts creators', text:
`I upload a video once and it goes to TikTok and YouTube Shorts, on the day I pick.

SocialMate does it on the free plan: ${PLAN_TIKTOK_VIDEOS.free} scheduled TikToks a month and no watermark.

${link}

(Partner link: I earn a commission if you upgrade.)` },
    { id: 'community', for: 'Discord and Telegram owners', text:
`If you run a Discord server or a Telegram channel, you can schedule your announcements to both from one place, free.

It's called SocialMate. ${posts} posts a month on the free plan.

${link}

(Partner link: I earn a commission if you upgrade.)` },
    { id: 'streamer', for: 'Streamers and clippers', text:
`Clip maker that runs in your browser: open a recording, it finds the loud moments, adds captions and makes vertical clips. No watermark.

Free with a SocialMate account.

${link}

(Partner link: I earn a commission if you upgrade.)` },
    { id: 'short', for: 'X and Bluesky, short', text:
`Free scheduler for ${freeList()}: ${link} (partner link)` },
    { id: 'answer', for: 'When someone asks what to use', text:
`I'd try SocialMate. The free plan covers ${posts} posts a month on ${freeList()}. X needs Pro, and there's no Instagram yet, so skip it if that's what you need most.

${link} (partner link, so I earn a little if you upgrade)` },
  ]
}

/** What a partner would earn a month from people who stay on Pro, in dollars. */
export const monthlyFromPro = (people: number, price: number, rate: number) => Math.round(people * price * rate * 100) / 100
