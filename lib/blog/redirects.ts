/**
 * Blog posts that shared a title with another post. Each extra copy answers
 * with a permanent redirect to the one kept (next.config.ts), and every list
 * of posts leaves it out: the blog index, the sitemap, the feed, the related
 * posts rail and the recent posts in llms.txt. The rows stay in blog_posts;
 * nothing is deleted, so a mistake here is undone by removing a line.
 *
 * Nov 29, 2026 (Joshua: "Yes, redirect them"): 10 sets, 22 posts, found by
 * `verify:content -- --db` plus a check against the posts in code. The copy
 * kept is the one Google showed in search where it had a preference
 * (Search Console impressions), else the longer, more recently updated one.
 *
 * No imports, so next.config.ts can read it. A target must be a post that is
 * kept, never another key: scripts/test-blog-redirects.mjs checks both.
 */
export const BLOG_REDIRECTS: Readonly<Record<string, string>> = {
  // "How to Repurpose One Piece of Content Across 6 Platforms" (neither in Google)
  'repurpose-content-across-6-platforms': 'repurpose-content-across-platforms',
  // "How to Write Social Media Captions That Actually Get Engagement"
  'write-social-media-captions-get-engagement': 'how-to-write-social-media-captions-that-get-engagement',
  'caption-writing-formula': 'how-to-write-social-media-captions-that-get-engagement',
  // "The Best Free Social Media Tools for Creators in 2026" (the post in code is the longest)
  'best-free-social-media-tools-creators-2026': 'free-social-media-tools-for-creators',
  'free-social-media-tools-2026': 'free-social-media-tools-for-creators',
  // "Bluesky vs Twitter in 2026: Where Should Creators Be?"
  'bluesky-vs-twitter-2026': 'bluesky-vs-twitter-creators-2026',
  // "Social Media Strategy for Small Businesses in 2026"
  'social-media-strategy-small-business-2026': 'small-business-social-media-strategy-2026',
  // "How to Schedule TikTok Posts for Free in 2026" (the kept one had 34 impressions, the other none)
  'how-to-schedule-tiktok-posts-free': 'schedule-tiktok-posts-free',
  // "The Creator Economy in 2026: What's Changed and What's Coming"
  'creator-economy-2026': 'creator-economy-2026-whats-changed',
  // "How to Build a Personal Brand on Social Media in 2026" (759 words against 321)
  'how-to-build-a-personal-brand-on-social-media': 'how-to-build-personal-brand-social-media-2026',
  // "How to Use AI to Write Better Social Media Captions" (the post in code, 522 words against 394)
  'ai-for-social-media': 'how-to-use-ai-for-social-media-captions',
  // "How to Schedule Posts on Bluesky in 2026" (the post in code, 560 words against 189)
  'how-to-schedule-posts-bluesky': 'how-to-schedule-posts-on-bluesky',
}

/** The slug a post redirects to, or null when the post is served as itself. */
export function blogRedirectTarget(slug: string): string | null {
  return Object.prototype.hasOwnProperty.call(BLOG_REDIRECTS, slug) ? BLOG_REDIRECTS[slug] : null
}

/** True for a post that redirects, so it belongs in no list of posts. */
export function isRedirectedPost(slug: string): boolean {
  return blogRedirectTarget(slug) !== null
}

/** The entries next.config.ts adds to redirects(): 308, permanent. */
export function blogRedirectRules(): { source: string; destination: string; permanent: true }[] {
  return Object.entries(BLOG_REDIRECTS).map(([from, to]) => ({
    source: `/blog/${from}`,
    destination: `/blog/${to}`,
    permanent: true,
  }))
}
