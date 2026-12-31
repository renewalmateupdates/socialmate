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
  /** What they came to do, from the first thing they did (firstActionOf). */
  action?: string | null
}

export interface FirstPublishGroup { label: string; signups: number; within24h: number; ever: number }

export interface FirstPublishSummary {
  /** Signups at least 24 hours old, so every one had the full day. */
  signups: number
  /** Of within24h, the ones who did it in the first hour. */
  within1h: number
  within24h: number
  ever: number
  /** Signups younger than 24 hours, left out of the rate. */
  tooRecent: number
  byLanding: FirstPublishGroup[]
  byAction: FirstPublishGroup[]
}

/**
 * Someone who came for a Link in Bio page or for clips never meant to schedule a
 * post, so counting them as a failure hid how setup was doing (two Reddit
 * commenters, Dec 31, 2026). Their first action says which they were.
 */
const ACTIONS: Record<string, string> = {
  funnel_connect_succeeded: 'Connected an account',
  funnel_bio_page_saved: 'Saved a Link in Bio page',
  funnel_clip_recording_opened: 'Made clips',
  funnel_clip_saved: 'Made clips',
  funnel_words_video_made: 'Made clips',
}
export const NO_ACTION = 'None of these'

/** Events oldest first. The first one that counts names each person. */
export function firstActionOf(events: { user_id: string; event_type: string }[]): Map<string, string> {
  const by = new Map<string, string>()
  for (const e of events) {
    const action = ACTIONS[e.event_type]
    if (action && !by.has(e.user_id)) by.set(e.user_id, action)
  }
  return by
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
  const byLanding = new Map<string, FirstPublishGroup>()
  const byAction = new Map<string, FirstPublishGroup>()
  let within1h = 0
  let within24h = 0
  let ever = 0
  for (const s of ready) {
    const first = firstPublishedAt.get(s.userId)
    const fast = publishedWithin(s.createdAt, first, FIRST_PUBLISH_HOURS)
    if (publishedWithin(s.createdAt, first, 1)) within1h++
    if (fast) within24h++
    if (first) ever++
    for (const [groups, label] of [[byLanding, s.landing || '(unknown)'], [byAction, s.action || NO_ACTION]] as const) {
      const g = groups.get(label) ?? { label, signups: 0, within24h: 0, ever: 0 }
      g.signups++
      if (fast) g.within24h++
      if (first) g.ever++
      groups.set(label, g)
    }
  }
  const ranked = (groups: Map<string, FirstPublishGroup>) =>
    Array.from(groups.values()).sort((a, b) => b.signups - a.signups || b.within24h - a.within24h).slice(0, 12)
  return {
    signups: ready.length,
    within1h,
    within24h,
    ever,
    tooRecent: signups.length - ready.length,
    byLanding: ranked(byLanding),
    byAction: ranked(byAction),
  }
}
