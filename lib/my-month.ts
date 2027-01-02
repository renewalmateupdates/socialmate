// "My month on SocialMate": the numbers on the shareable card (PR 1000).
// Counts the person's own published posts in a calendar month (UTC), so the
// card says only what they did. Posts publish to several platforms at once:
// `posts` counts posts, `deliveries` counts post x platform.
export type MonthPost = { platforms: string[] | null; published_at: string | null }
export type MonthStats = { month: string; posts: number; deliveries: number; platforms: string[]; activeDays: number }

export function monthBounds(ym: string): { start: string; end: string } {
  const [y, m] = ym.split('-').map(Number)
  return { start: new Date(Date.UTC(y, m - 1, 1)).toISOString(), end: new Date(Date.UTC(y, m, 1)).toISOString() }
}

export function currentMonth(now = new Date()): string {
  return now.toISOString().slice(0, 7)
}

export function monthStats(month: string, rows: MonthPost[]): MonthStats {
  const platforms = new Set<string>()
  const days = new Set<string>()
  let deliveries = 0
  for (const r of rows) {
    for (const p of r.platforms ?? []) platforms.add(p)
    deliveries += (r.platforms ?? []).length
    if (r.published_at) days.add(r.published_at.slice(0, 10))
  }
  return { month, posts: rows.length, deliveries, platforms: Array.from(platforms).sort(), activeDays: days.size }
}

export function monthName(ym: string): string {
  return new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

const NAMES: Record<string, string> = { instagram_reminder: 'Instagram', twitter: 'X', bluesky: 'Bluesky', mastodon: 'Mastodon', discord: 'Discord', telegram: 'Telegram', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', threads: 'Threads' }
export const platformLabel = (p: string) => NAMES[p] ?? p

/** The text a share button prefills. Plain, no hashtags, one link. */
export function shareText(s: MonthStats): string {
  if (s.posts === 0) return `Starting my posting streak on SocialMate. socialmate.studio`
  const where = s.platforms.length === 1 ? platformLabel(s.platforms[0]) : `${s.platforms.length} platforms`
  return `My ${monthName(s.month).split(' ')[0]}: ${s.posts} ${s.posts === 1 ? 'post' : 'posts'} to ${where}, on ${s.activeDays} ${s.activeDays === 1 ? 'day' : 'days'}. Scheduled with SocialMate, free. socialmate.studio`
}
