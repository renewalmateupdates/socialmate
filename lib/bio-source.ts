// Where a Link in Bio click came from, as a platform name. Apps open links in
// their own browser and often send no referrer, so the user agent is read
// first (TikTok, Instagram, Facebook, LinkedIn, X and Threads mark theirs),
// then the page the visitor came from. Stored in bio_link_clicks.referrer.

const UA_RULES: Array<[RegExp, string]> = [
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'],
  [/Barcelona/i, 'Threads'],
  [/Instagram/i, 'Instagram'],
  [/FBAN|FBAV|FB_IAB/i, 'Facebook'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/Twitter/i, 'X'],
]

const HOST_RULES: Array<[RegExp, string]> = [
  [/(^|\.)tiktok\.com$/, 'TikTok'],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, 'X'],
  [/(^|\.)bsky\.app$/, 'Bluesky'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)(facebook\.com|fb\.com|l\.facebook\.com)$/, 'Facebook'],
  [/(^|\.)threads\.(net|com)$/, 'Threads'],
  [/(^|\.)(discord\.com|discordapp\.com)$/, 'Discord'],
  [/(^|\.)(t\.me|telegram\.org)$/, 'Telegram'],
  [/(^|\.)reddit\.com$/, 'Reddit'],
  [/(^|\.)google\.[a-z.]+$/, 'Google'],
]

export const DIRECT = 'Direct or unknown'

export function bioClickSource(userAgent: string | null | undefined, referrer: string | null | undefined): string {
  const ua = userAgent || ''
  for (const [re, name] of UA_RULES) if (re.test(ua)) return name
  if (!referrer) return DIRECT
  let host = ''
  try { host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '') } catch { return DIRECT }
  for (const [re, name] of HOST_RULES) if (re.test(host)) return name
  if (/(^|\.)socialmate\.studio$/.test(host) || host === 'localhost') return DIRECT
  return mastodonLike(host) ? 'Mastodon' : host
}

// Mastodon has thousands of servers; the common ones are named for it.
function mastodonLike(host: string): boolean {
  return /(^|\.)(mastodon\.[a-z.]+|mstdn\.[a-z.]+|mas\.to|fosstodon\.org|hachyderm\.io|infosec\.exchange)$/.test(host)
}

/** Counts per source, biggest first. */
export function countBySource(rows: Array<{ referrer: string | null }>): Array<{ source: string; clicks: number }> {
  const m: Record<string, number> = {}
  for (const r of rows) {
    const s = r.referrer && !/^https?:/.test(r.referrer) ? r.referrer : DIRECT
    m[s] = (m[s] ?? 0) + 1
  }
  return Object.entries(m).map(([source, clicks]) => ({ source, clicks })).sort((a, b) => b.clicks - a.clicks)
}
