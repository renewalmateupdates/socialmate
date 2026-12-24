// A month of one workspace's posts as a report an agency can hand to a client:
// a summary per platform (sent, failed, likes, reposts, replies) and every
// post, as CSV. Engagement comes from lib/engagement.ts (Bluesky, Mastodon);
// other platforms show blank, never zero, so a gap reads as "not measured".
import type { EngagementPost } from './engagement'

export type Engagement = { likes: number; reposts: number; replies: number }

export type ReportPost = {
  id: string
  content: string | null
  platforms: string[] | null
  status: string | null
  scheduled_at: string | null
  published_at: string | null
  platform_post_ids: Record<string, unknown> | null
  platform_errors: Record<string, unknown> | null
  bluesky_stats?: EngagementPost['bluesky_stats']
  mastodon_stats?: EngagementPost['mastodon_stats']
}

export type PlatformSummary = {
  platform: string; sent: number; failed: number
  measured: boolean; likes: number; reposts: number; replies: number
}

/** 'YYYY-MM' to the UTC start and end of that month; null when malformed. */
export function monthRange(month: string): { start: string; end: string } | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month)
  if (!m) return null
  const y = Number(m[1]); const mo = Number(m[2])
  return { start: new Date(Date.UTC(y, mo - 1, 1)).toISOString(), end: new Date(Date.UTC(y, mo, 1)).toISOString() }
}

/** When a post counts for the report: when it went out, else when it was due. */
export function reportTime(p: ReportPost): string | null {
  return p.published_at || p.scheduled_at
}

export function engagementOf(p: EngagementPost, platform: string): Engagement | null {
  if (platform === 'bluesky' && p.bluesky_stats) {
    const s = p.bluesky_stats
    return { likes: s.likes ?? 0, reposts: s.reposts ?? 0, replies: s.replies ?? 0 }
  }
  if (platform === 'mastodon' && p.mastodon_stats) {
    const s = p.mastodon_stats
    return { likes: s.favourites_count ?? 0, reposts: s.reblogs_count ?? 0, replies: s.replies_count ?? 0 }
  }
  return null
}

export function sentTo(p: ReportPost): string[] {
  // Video Studio's copy in posts is 'published' with no post id, so a
  // published post with no error for a platform counts as sent there.
  const ids = p.platform_post_ids ?? {}
  const errs = p.platform_errors ?? {}
  return (p.platforms ?? []).filter(pl => ids[pl] != null || (p.status === 'published' && errs[pl] == null))
}

export function failedOn(p: ReportPost): string[] {
  const sent = sentTo(p)
  return (p.platforms ?? []).filter(pl => !sent.includes(pl)
    && (p.status === 'failed' || p.status === 'partial' || (p.platform_errors != null && p.platform_errors[pl] != null)))
}

export function summarize(posts: ReportPost[]): PlatformSummary[] {
  const m: Record<string, PlatformSummary> = {}
  const row = (pl: string) => (m[pl] ??= { platform: pl, sent: 0, failed: 0, measured: false, likes: 0, reposts: 0, replies: 0 })
  for (const p of posts) {
    for (const pl of sentTo(p)) {
      const r = row(pl); r.sent++
      const e = engagementOf(p, pl)
      if (e) { r.measured = true; r.likes += e.likes; r.reposts += e.reposts; r.replies += e.replies }
    }
    for (const pl of failedOn(p)) row(pl).failed++
  }
  return Object.values(m).sort((a, b) => b.sent - a.sent || a.platform.localeCompare(b.platform))
}

const some = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

/** "1 like, 3 reposts, 0 replies" */
export const engagementLine = (e: Engagement) => `${some(e.likes, 'like', 'likes')}, ${some(e.reposts, 'repost', 'reposts')}, ${some(e.replies, 'reply', 'replies')}`

export type ReportRow = { id: string; at: string | null; text: string; sent: string[]; failed: string[]; engagement: Engagement | null }

/** The same posts for the page that prints as a PDF, oldest first. */
export function reportRows(posts: ReportPost[]): ReportRow[] {
  return [...posts].sort((a, b) => (reportTime(a) || '').localeCompare(reportTime(b) || '')).map(p => {
    const sent = sentTo(p)
    const parts = sent.map(pl => engagementOf(p, pl)).filter((e): e is Engagement => e !== null)
    return {
      id: p.id, at: reportTime(p), text: (p.content || '').replace(/\s+/g, ' ').trim(), sent, failed: failedOn(p),
      engagement: parts.length ? parts.reduce((a, e) => ({ likes: a.likes + e.likes, reposts: a.reposts + e.reposts, replies: a.replies + e.replies })) : null,
    }
  })
}

function cell(v: string): string {
  // Quote every cell; neutralize spreadsheet formulas.
  const safe = /^[=+\-@]/.test(v) ? `'${v}` : v
  return `"${safe.replace(/"/g, '""')}"`
}

const n = (measured: boolean, v: number) => (measured ? String(v) : '')

export function reportCsv(workspaceName: string, month: string, posts: ReportPost[]): string {
  const lines: string[] = []
  const summary = summarize(posts)
  const tot = summary.reduce((a, r) => ({ sent: a.sent + r.sent, failed: a.failed + r.failed, likes: a.likes + r.likes, reposts: a.reposts + r.reposts, replies: a.replies + r.replies }), { sent: 0, failed: 0, likes: 0, reposts: 0, replies: 0 })
  const anyMeasured = summary.some(r => r.measured)
  lines.push([cell('Report'), cell(`${workspaceName}, ${month}`)].join(','))
  lines.push([cell('Posts'), cell(String(posts.length))].join(','))
  lines.push('')
  lines.push(['Platform', 'Sent', 'Failed', 'Likes', 'Reposts', 'Replies'].map(cell).join(','))
  for (const r of summary) lines.push([r.platform, String(r.sent), String(r.failed), n(r.measured, r.likes), n(r.measured, r.reposts), n(r.measured, r.replies)].map(cell).join(','))
  lines.push(['Total', String(tot.sent), String(tot.failed), n(anyMeasured, tot.likes), n(anyMeasured, tot.reposts), n(anyMeasured, tot.replies)].map(cell).join(','))
  lines.push(cell('Likes, reposts and replies are measured on Bluesky and Mastodon. Blank means the platform does not share them with SocialMate.'))
  lines.push('')
  lines.push(['Date (UTC)', 'Status', 'Platforms', 'Sent to', 'Failed on', 'Likes', 'Reposts', 'Replies', 'Post'].map(cell).join(','))
  const sorted = [...posts].sort((a, b) => (reportTime(a) || '').localeCompare(reportTime(b) || ''))
  for (const p of sorted) {
    let measured = false; let likes = 0; let reposts = 0; let replies = 0
    for (const pl of sentTo(p)) {
      const e = engagementOf(p, pl)
      if (e) { measured = true; likes += e.likes; reposts += e.reposts; replies += e.replies }
    }
    lines.push([
      (reportTime(p) || '').slice(0, 16).replace('T', ' '),
      p.status || '',
      (p.platforms ?? []).join(' '),
      sentTo(p).join(' '),
      failedOn(p).join(' '),
      n(measured, likes), n(measured, reposts), n(measured, replies),
      (p.content || '').replace(/\s+/g, ' ').trim(),
    ].map(cell).join(','))
  }
  return lines.join('\r\n') + '\r\n'
}
