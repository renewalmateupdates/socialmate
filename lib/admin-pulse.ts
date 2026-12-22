/**
 * The two readings on the admin Bridge that no other page computes: activity by
 * day, and where the people who signed up recently stopped.
 */

const ZONE = 'America/New_York'
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

/** The Eastern calendar day a moment falls on, as YYYY-MM-DD. */
export function easternDay(at: string | number | Date): string {
  return dayKey.format(new Date(at))
}

/** The last `count` Eastern days, oldest first, today included. */
export function lastEasternDays(count: number, now: number): string[] {
  const [y, m, d] = easternDay(now).split('-').map(Number)
  // Calendar arithmetic in UTC, so a 23 or 25 hour day can't skip or repeat one.
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - 1, d - (count - 1 - i))).toISOString().slice(0, 10))
}

export interface DayRow { day: string; signups: number; posts: number }

export function byDay(days: string[], signups: string[], posts: string[]): DayRow[] {
  const rows = new Map<string, DayRow>(days.map(day => [day, { day, signups: 0, posts: 0 }]))
  for (const at of signups) { const r = rows.get(easternDay(at)); if (r) r.signups++ }
  for (const at of posts)   { const r = rows.get(easternDay(at)); if (r) r.posts++ }
  return Array.from(rows.values())
}

/** The events that mean someone reached a place they can post from. */
export const COMPOSER_EVENTS = ['funnel_compose_opened', 'funnel_tiktok_studio_opened']

export interface LeakStage { name: string; people: number; lost: number; lostPct: number }

/**
 * Where a group of signups stopped. Each stage counts only people who also
 * passed the one before it, so a drop is never negative and always means
 * people. "Posted or scheduled" counts scheduled posts: counting published
 * ones alone read 1 of 26 on Dec 21, 2026, when the answer was 3.
 */
export function leakStages(
  signups: string[],
  sets: { connected: ReadonlySet<string>; opened: ReadonlySet<string>; posted: ReadonlySet<string> },
): { stages: LeakStage[]; worst: string | null } {
  const connected = signups.filter(id => sets.connected.has(id))
  // A post is proof they got to a composer, even where the visit wasn't recorded.
  const opened    = connected.filter(id => sets.opened.has(id) || sets.posted.has(id))
  const posted    = opened.filter(id => sets.posted.has(id))
  const counts: [string, number][] = [
    ['Signed up', signups.length], ['Connected an account', connected.length],
    ['Opened Compose or Studio', opened.length], ['Posted or scheduled', posted.length],
  ]
  const stages = counts.map(([name, people], i) => {
    const before = i === 0 ? people : counts[i - 1][1]
    const lost = before - people
    return { name, people, lost, lostPct: before > 0 ? Math.round((lost / before) * 100) : 0 }
  })
  const worst = stages.slice(1).filter(s => s.lost > 0).sort((a, b) => b.lost - a.lost)[0]
  return { stages, worst: worst?.name ?? null }
}
