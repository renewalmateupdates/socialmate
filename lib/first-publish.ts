/**
 * First publish within 24 hours of signing up: the number a Reddit commenter
 * suggested tracking instead of signups (Dec 10, 2026). Signups were 339 and
 * people who ever posted 16, so the drop is between connecting and the first
 * post, and that window is minutes long, not days.
 *
 * Pure, so scripts/test-first-publish.mjs can hold it.
 */

export const FIRST_PUBLISH_HOURS = 24

export interface FirstPublishSignup {
  userId: string
  createdAt: string
  /** The first page they landed on, from signup_completed. */
  landing?: string | null
}

export interface FirstPublishGroup { label: string; signups: number; within24h: number; ever: number }

export interface FirstPublishSummary {
  /** Signups at least 24 hours old, so every one had the full day. */
  signups: number
  within24h: number
  ever: number
  /** Signups younger than 24 hours, left out of the rate. */
  tooRecent: number
  byLanding: FirstPublishGroup[]
}

export function publishedWithin(createdAt: string, firstPublishedAt: string | undefined, hours: number): boolean {
  if (!firstPublishedAt) return false
  const gap = Date.parse(firstPublishedAt) - Date.parse(createdAt)
  return gap >= 0 ? gap <= hours * 3_600_000 : true // a post before the signup row (clock skew) counts
}

export function summarizeFirstPublish(
  signups: FirstPublishSignup[],
  firstPublishedAt: Map<string, string>,
  now: number = Date.now(),
): FirstPublishSummary {
  const ready = signups.filter(s => now - Date.parse(s.createdAt) >= FIRST_PUBLISH_HOURS * 3_600_000)
  const groups = new Map<string, FirstPublishGroup>()
  let within24h = 0
  let ever = 0
  for (const s of ready) {
    const first = firstPublishedAt.get(s.userId)
    const fast = publishedWithin(s.createdAt, first, FIRST_PUBLISH_HOURS)
    if (fast) within24h++
    if (first) ever++
    const label = s.landing || '(unknown)'
    const g = groups.get(label) ?? { label, signups: 0, within24h: 0, ever: 0 }
    g.signups++
    if (fast) g.within24h++
    if (first) g.ever++
    groups.set(label, g)
  }
  return {
    signups: ready.length,
    within24h,
    ever,
    tooRecent: signups.length - ready.length,
    byLanding: Array.from(groups.values()).sort((a, b) => b.signups - a.signups || b.within24h - a.within24h).slice(0, 12),
  }
}
