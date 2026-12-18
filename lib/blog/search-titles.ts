/**
 * Search titles and descriptions for blog posts that Google showed often and
 * nobody clicked (Search Console, Nov 17 to Dec 16, 2026: about 17,000
 * impressions, 0 clicks). The post's own title stays its <h1>; these replace
 * only what a results page shows. The layout adds " | SocialMate".
 *
 * Every number here comes from lib/plan.ts and lib/site-facts.ts as of Dec 17,
 * 2026 (Free 250 posts and 50 AI credits a month, Pro $8). Re-read Search
 * Console about a month after a change before adding or editing entries.
 */
export const SEARCH_TITLES: Record<string, { title: string; description: string }> = {
  'loomly-alternative': {
    title: 'Loomly Alternatives in 2026: Free Plan, Pro at $8/mo',
    description: 'Loomly alternatives compared on price and platforms. SocialMate is free for 250 posts a month, with Pro at $8 and TikTok, Bluesky and Discord included.',
  },
  'planoly-alternative-2026': {
    title: 'Planoly Alternatives for More Than Instagram (2026)',
    description: 'Planoly is built around Instagram. These alternatives schedule to TikTok, YouTube, Bluesky, LinkedIn and more, and SocialMate starts free.',
  },
  'agorapulse-alternative': {
    title: 'Agorapulse Alternatives From $0 a Month (2026)',
    description: 'Agorapulse alternatives at every price, including free. SocialMate schedules 250 posts a month free and Pro is $8, with no per-seat charge up to 5 seats.',
  },
  'later-alternative-social-media': {
    title: 'Later Alternatives With a Real Free Plan (2026)',
    description: "Later alternatives compared. SocialMate's free plan schedules 250 posts a month with 50 AI credits, and TikTok, Bluesky and Discord are included.",
  },
  'social-media-scheduling-tools-small-business': {
    title: 'Cheap Social Media Schedulers for Small Business',
    description: 'Social media schedulers a small business can afford in 2026, compared on price and platforms. SocialMate is free for 250 posts a month; Pro is $8.',
  },
  'ai-social-media-caption-generator': {
    title: 'Best AI Caption Generators in 2026, Free Options First',
    description: 'AI caption generators compared, starting with the free ones. SocialMate includes 50 free AI credits a month for captions, hooks and hashtags.',
  },
  'best-ai-writing-tools-social-media-captions-2026': {
    title: "AI Writing Tools for Captions: What's Free in 2026",
    description: 'Which AI writing tools for social captions are free and which charge, and how to get captions that sound like you. Includes 50 free credits a month.',
  },
  'tiktok-scheduling-tool-comparison': {
    title: 'Free TikTok Schedulers Compared: Direct Post vs Drafts',
    description: 'TikTok schedulers compared on what matters: whether they post publicly or only to drafts, and what is free. SocialMate posts publicly on its free plan.',
  },
  'twitter-x-worth-it-creators-2026': {
    title: 'Is X Still Worth It for Creators in 2026? Honest Answer',
    description: 'What X still does well for creators in 2026, what changed, and when Bluesky or Threads is the better bet. A straight answer, not a hot take.',
  },
  'twitter-x-alternatives-2026': {
    title: 'X (Twitter) Alternatives in 2026: Where Creators Went',
    description: 'Where creators and communities moved after X: Bluesky, Threads, Mastodon and more, with who each one suits and how to post to several at once.',
  },
  'best-bluesky-scheduler-tool': {
    title: 'Best Bluesky Schedulers in 2026 (Free Options Included)',
    description: 'Bluesky schedulers compared on price, threads and hashtags. SocialMate schedules Bluesky free, alongside TikTok, Mastodon, Discord and Telegram.',
  },
}

export function searchTitleFor(slug: string) {
  return SEARCH_TITLES[slug]
}
