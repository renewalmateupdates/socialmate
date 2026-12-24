/**
 * The usual good hours on each platform, best first, as clock hours in the
 * person's own time zone. General advice, the same for everyone. Compose's
 * "Use best time" takes the first; Smart Queue works down the list.
 */
export const USUAL_HOURS: Record<string, number[]> = {
  bluesky:  [9, 8, 10],
  mastodon: [10, 9, 11],
  twitter:  [9, 8, 12, 13],
  linkedin: [9, 8, 12],
  telegram: [8, 9, 18, 19, 20],
  discord:  [17, 18, 19, 20, 16, 21],
  youtube:  [15, 14, 13, 12, 16],
}

/** For a platform with no list of its own. */
export const ANY_HOURS = [9, 12, 15]

export function usualHour(platform: string): number {
  return (USUAL_HOURS[platform] ?? ANY_HOURS)[0]
}
