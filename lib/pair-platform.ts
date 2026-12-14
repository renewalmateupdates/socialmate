/**
 * The second platform to suggest to someone with exactly one connected.
 *
 * Dec 14, 2026 read of the 15 outside accounts that posted that month: 14
 * posted to one platform only, and the ones who posted most paired a
 * community channel (Discord, Telegram) with Bluesky. Each suggestion is free
 * on every plan and live for everyone, so it never points at X (paid) or at a
 * platform still in review.
 */
export type PairSuggestion = { platform: string; label: string; why: string }

const PAIRS: Record<string, PairSuggestion> = {
  tiktok:   { platform: 'youtube',  label: 'YouTube',  why: 'The same vertical video goes up as a YouTube Short, from the same place.' },
  youtube:  { platform: 'tiktok',   label: 'TikTok',   why: 'Your Shorts can go to TikTok too, posted publicly or saved to drafts.' },
  telegram: { platform: 'bluesky',  label: 'Bluesky',  why: 'One post reaches your channel and a public feed at the same time.' },
  discord:  { platform: 'bluesky',  label: 'Bluesky',  why: 'Announce to your server and to a public feed with one post.' },
  bluesky:  { platform: 'mastodon', label: 'Mastodon', why: 'A similar open audience, and the same post goes to both.' },
  mastodon: { platform: 'bluesky',  label: 'Bluesky',  why: 'A similar open audience, and the same post goes to both.' },
  linkedin: { platform: 'bluesky',  label: 'Bluesky',  why: 'Share the same post with a second, open audience.' },
  twitter:  { platform: 'bluesky',  label: 'Bluesky',  why: 'The same short post fits Bluesky, and Bluesky is free on every plan.' },
}

/** A suggestion only when exactly one platform is connected. */
export function pairSuggestion(connected: Iterable<string>): PairSuggestion | null {
  const list = Array.from(new Set(connected))
  if (list.length !== 1) return null
  return PAIRS[list[0]] ?? null
}
