// The numbers on /analytics, worked out from a workspace's posts. Pure, so
// scripts/test-analytics-stats.mjs can run it.
//
// Days and hours are the reader's own (tz). The page used to cut days at UTC
// midnight, so a post sent at 9 PM in New York counted on the next day.
import { engagementOf, sentTo, type Engagement, type ReportPost } from './client-report'

export const ANALYTICS_RANGES = [7, 30, 90, 180] as const
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number]

type Snapshot = { likes?: number; reposts?: number; replies?: number }

export type StatPost = ReportPost & {
  created_at: string | null
  /** Read 1 and 24 hours after posting by the fetch-post-analytics job. */
  analytics?: { bluesky?: Snapshot; mastodon?: Snapshot; fetched_at_1h?: string; fetched_at_24h?: string } | null
}

export type AnalyticsRow = { id: string; text: string; platforms: string[]; at: string; engagement: Engagement | null }

export type AnalyticsStats = {
  range: AnalyticsRange
  total: number
  failed: number
  this_month: number
  same_days_last_month: number
  per_week: number
  days: { date: string; count: number }[]
  /** [weekday, Sunday first][hour] */
  grid: number[][]
  by_platform: { platform: string; count: number }[]
  engagement: Engagement & { posts: number; checked_at: string | null }
  posts: AnalyticsRow[]
}

/** The widest range a plan covers that is no wider than the one asked for. */
export function allowedRange(asked: number, historyDays: number): AnalyticsRange {
  const open = ANALYTICS_RANGES.filter(r => r <= historyDays)
  return open.filter(r => r <= asked).pop() ?? open[0] ?? 7
}

/** How far back to read: the range, and enough for the month and 8-week cards. */
export function readSince(range: number, now: Date): string {
  return new Date(now.getTime() - (Math.max(range, 62) + 2) * 86_400_000).toISOString()
}

/** When a post went out. */
export const wentOutAt = (p: StatPost): string | null => p.published_at || p.scheduled_at || p.created_at

export function engagementFor(p: StatPost): Engagement | null {
  const parts = (['bluesky', 'mastodon'] as const).map(pl => {
    const fresh = engagementOf(p, pl)
    const kept = p.analytics?.[pl]
    return fresh ?? (kept ? { likes: kept.likes ?? 0, reposts: kept.reposts ?? 0, replies: kept.replies ?? 0 } : null)
  }).filter((e): e is Engagement => e !== null)
  if (parts.length === 0) return null
  return parts.reduce((a, e) => ({ likes: a.likes + e.likes, reposts: a.reposts + e.reposts, replies: a.replies + e.replies }))
}

function checkedAt(p: StatPost): string | null {
  return [p.bluesky_stats?.fetched_at, p.mastodon_stats?.fetched_at, p.analytics?.fetched_at_24h, p.analytics?.fetched_at_1h]
    .filter((t): t is string => !!t).sort().pop() ?? null
}

/** A time zone the runtime knows, else UTC. */
export function safeZone(tz: string | null | undefined): string {
  try { return new Intl.DateTimeFormat('en-US', { timeZone: tz || 'UTC' }).resolvedOptions().timeZone } catch { return 'UTC' }
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Reads a moment as the reader's day (YYYY-MM-DD), weekday and hour. */
export function localClock(tz: string) {
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', hourCycle: 'h23' })
  return (at: Date) => {
    const p = Object.fromEntries(fmt.formatToParts(at).map(x => [x.type, x.value]))
    return { day: `${p.year}-${p.month}-${p.day}`, weekday: WEEKDAYS.indexOf(p.weekday), hour: Number(p.hour) }
  }
}

/** The `n` days that end today, oldest first. Stepped in UTC, so a clock change can't skip or repeat one. */
export function lastDays(today: string, n: number): string[] {
  const end = Date.parse(`${today}T00:00:00Z`)
  return Array.from({ length: n }, (_, i) => new Date(end - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10))
}

function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)
}

export function analyticsStats(posts: StatPost[], opts: { now: Date; tz: string; range: AnalyticsRange }): AnalyticsStats {
  const clock = localClock(safeZone(opts.tz))
  const today = clock(opts.now).day
  const month = today.slice(0, 7), lastMonth = previousMonth(month), dayOfMonth = today.slice(8)
  const days = lastDays(today, opts.range).map(date => ({ date, count: 0 }))
  const at = new Map(days.map((d, i) => [d.date, i]))
  const eightWeeks = new Set(lastDays(today, 56))
  const grid = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0))
  const platforms: Record<string, number> = {}
  const engagement = { likes: 0, reposts: 0, replies: 0, posts: 0, checked_at: null as string | null }
  const rows: AnalyticsRow[] = []
  let total = 0, failed = 0, thisMonth = 0, sameDaysLastMonth = 0, recent = 0

  for (const p of posts) {
    const when = wentOutAt(p)
    if (!when) continue
    const c = clock(new Date(when))
    const i = at.get(c.day)
    if (p.status === 'failed') { if (i !== undefined) failed++; continue }
    if (p.status !== 'published' && p.status !== 'partial') continue
    if (c.day.startsWith(month)) thisMonth++
    if (c.day.startsWith(lastMonth) && c.day.slice(8) <= dayOfMonth) sameDaysLastMonth++
    if (eightWeeks.has(c.day)) recent++
    if (i === undefined) continue

    total++
    days[i].count++
    grid[c.weekday][c.hour]++
    for (const pl of sentTo(p)) platforms[pl] = (platforms[pl] ?? 0) + 1
    const e = engagementFor(p)
    if (e) {
      engagement.posts++
      engagement.likes += e.likes; engagement.reposts += e.reposts; engagement.replies += e.replies
      const seen = checkedAt(p)
      if (seen && (!engagement.checked_at || seen > engagement.checked_at)) engagement.checked_at = seen
    }
    rows.push({ id: p.id, text: (p.content ?? '').replace(/\s+/g, ' ').trim().slice(0, 160), platforms: sentTo(p), at: when, engagement: e })
  }

  const score = (r: AnalyticsRow) => (r.engagement ? r.engagement.likes + r.engagement.reposts + r.engagement.replies : 0)
  rows.sort((a, b) => score(b) - score(a) || b.at.localeCompare(a.at))

  return {
    range: opts.range, total, failed,
    this_month: thisMonth, same_days_last_month: sameDaysLastMonth, per_week: Math.round((recent / 8) * 10) / 10,
    days, grid,
    by_platform: Object.entries(platforms).map(([platform, count]) => ({ platform, count })).sort((a, b) => b.count - a.count || a.platform.localeCompare(b.platform)),
    engagement,
    posts: rows.slice(0, 10),
  }
}

/** Bars for the chart: a day each up to 30 days, a week each beyond that. */
export function chartBars(days: { date: string; count: number }[]): { from: string; to: string; count: number }[] {
  const size = days.length > 31 ? 7 : 1
  const bars: { from: string; to: string; count: number }[] = []
  // Counted back from today, so the last bar is always a full one.
  for (let end = days.length; end > 0; end -= size) {
    const slice = days.slice(Math.max(0, end - size), end)
    bars.unshift({ from: slice[0].date, to: slice[slice.length - 1].date, count: slice.reduce((n, d) => n + d.count, 0) })
  }
  return bars
}

/** The top of the chart's scale: a round, even number at or above the tallest bar, so half of it is a whole post. */
export function niceTop(max: number): number {
  if (max <= 4) return 4
  const unit = 10 ** Math.floor(Math.log10(max))
  return [1, 2, 4, 6, 8, 10].map(k => k * unit).find(v => v >= max) ?? 10 * unit
}
