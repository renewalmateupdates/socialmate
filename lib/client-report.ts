// A month of one workspace's posts as a report an agency can hand to a client:
// a summary per platform (sent, failed) and every post, as CSV.

export type ReportPost = {
  id: string
  content: string | null
  platforms: string[] | null
  status: string | null
  scheduled_at: string | null
  published_at: string | null
  platform_post_ids: Record<string, unknown> | null
  platform_errors: Record<string, unknown> | null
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

export function summarize(posts: ReportPost[]): Array<{ platform: string; sent: number; failed: number }> {
  const m: Record<string, { sent: number; failed: number }> = {}
  for (const p of posts) {
    for (const pl of p.platforms ?? []) {
      const row = (m[pl] ??= { sent: 0, failed: 0 })
      if (p.platform_post_ids && p.platform_post_ids[pl] != null) row.sent++
      else if (p.status === 'failed' || p.status === 'partial' || (p.platform_errors && p.platform_errors[pl] != null)) row.failed++
    }
  }
  return Object.entries(m).map(([platform, v]) => ({ platform, ...v })).sort((a, b) => b.sent - a.sent)
}

function cell(v: string): string {
  // Quote every cell; neutralize spreadsheet formulas.
  const safe = /^[=+\-@]/.test(v) ? `'${v}` : v
  return `"${safe.replace(/"/g, '""')}"`
}

export function reportCsv(workspaceName: string, month: string, posts: ReportPost[]): string {
  const lines: string[] = []
  lines.push([cell('Report'), cell(`${workspaceName}, ${month}`)].join(','))
  lines.push('')
  lines.push(['Platform', 'Sent', 'Failed'].map(cell).join(','))
  for (const s of summarize(posts)) lines.push([cell(s.platform), cell(String(s.sent)), cell(String(s.failed))].join(','))
  lines.push('')
  lines.push(['Date (UTC)', 'Status', 'Platforms', 'Sent to', 'Failed on', 'Post'].map(cell).join(','))
  const sorted = [...posts].sort((a, b) => (reportTime(a) || '').localeCompare(reportTime(b) || ''))
  for (const p of sorted) {
    const sent = Object.keys(p.platform_post_ids ?? {}).filter(k => (p.platform_post_ids as Record<string, unknown>)[k] != null)
    const failed = (p.platforms ?? []).filter(pl => !sent.includes(pl) && (p.status === 'failed' || p.status === 'partial' || (p.platform_errors && p.platform_errors[pl] != null)))
    lines.push([
      (reportTime(p) || '').slice(0, 16).replace('T', ' '),
      p.status || '',
      (p.platforms ?? []).join(' '),
      sent.join(' '),
      failed.join(' '),
      (p.content || '').replace(/\s+/g, ' ').trim(),
    ].map(cell).join(','))
  }
  return lines.join('\r\n') + '\r\n'
}
