/**
 * Growth partners: people on a marketing trial who bring signups through their
 * own tracked links (Dec 14, 2026). Who they are lives in the GROWTH_PARTNERS
 * environment variable, never in this public repo:
 *
 *   GROWTH_PARTNERS="person@example.com=ace@2026-12-15, other@example.com=bo"
 *
 * Each entry is an email, a short code for the links, and optionally the day the
 * trial started (counts begin there). /growth shows a partner their own numbers;
 * the admin sees every partner's. Only counts are shown, never who signed up.
 *
 * Pure, so scripts/test-growth-partners.mjs can hold it.
 */

export type GrowthPartner = { email: string; code: string; since: string | null }

/** The trial's targets, agreed Dec 14, 2026. */
export const GROWTH_KPIS = { signups: 30, connectRate: 0.4, firstPost24hRate: 0.2 } as const

export const GROWTH_CHANNELS = ['reddit', 'bluesky', 'x', 'linkedin', 'tiktok', 'youtube', 'other'] as const

/**
 * Trials that are over, by link code. The page closes for that person; the
 * admin still sees the numbers. Old links keep opening the site, so a post that
 * is already out there never leads to a dead page.
 */
export const ENDED_CODES: readonly string[] = ['ace']

export function trialIsOpen(partner: GrowthPartner | null): partner is GrowthPartner {
  return !!partner && !ENDED_CODES.includes(partner.code)
}

const CODE = /^[a-z0-9-]{2,30}$/

export function parseGrowthPartners(raw: string | undefined): GrowthPartner[] {
  if (!raw) return []
  const out: GrowthPartner[] = []
  for (const part of raw.split(',')) {
    const [email, rest] = part.trim().split('=')
    if (!email || !rest || !email.includes('@')) continue
    const [code, since] = rest.trim().toLowerCase().split('@')
    if (!CODE.test(code)) continue
    const day = since && /^\d{4}-\d{2}-\d{2}$/.test(since) && !Number.isNaN(Date.parse(since)) ? since : null
    out.push({ email: email.trim().toLowerCase(), code, since: day })
  }
  return out
}

export function partnerForEmail(partners: GrowthPartner[], email: string | null | undefined): GrowthPartner | null {
  if (!email) return null
  const e = email.toLowerCase()
  return partners.find(p => p.email === e) ?? null
}

export function growthCampaign(code: string): string {
  return `growth-${code}`
}

/** A link that records the partner's campaign and the channel on every signup it brings. */
export function trackedLink(origin: string, path: string, code: string, channel: string): string {
  const url = new URL(path.startsWith('/') ? path : `/${path}`, origin)
  url.searchParams.set('utm_source', channel)
  url.searchParams.set('utm_medium', 'partner')
  url.searchParams.set('utm_campaign', growthCampaign(code))
  return url.toString()
}

export type GrowthSignup = { userId: string; createdAt: string; source: string | null }

export type GrowthSummary = {
  signups: number
  connected: number
  /** Signups at least 24 hours old: the base for the first-post rate. */
  readyFor24h: number
  firstPost24h: number
  publishedEver: number
  bySource: { source: string; signups: number; connected: number; publishedEver: number }[]
  byDay: { day: string; signups: number }[]
}

export function summarizeGrowth(
  signups: GrowthSignup[],
  connected: Set<string>,
  firstPublishedAt: Map<string, string>,
  now: number = Date.now(),
): GrowthSummary {
  const day = 86_400_000
  const sources = new Map<string, { source: string; signups: number; connected: number; publishedEver: number }>()
  const days = new Map<string, number>()
  let conn = 0, ready = 0, fast = 0, ever = 0
  for (const s of signups) {
    const created = Date.parse(s.createdAt)
    const first = firstPublishedAt.get(s.userId)
    const isConn = connected.has(s.userId)
    if (isConn) conn++
    if (first) ever++
    if (now - created >= day) {
      ready++
      if (first && Date.parse(first) - created <= day) fast++
    }
    const key = s.source || '(none)'
    const g = sources.get(key) ?? { source: key, signups: 0, connected: 0, publishedEver: 0 }
    g.signups++
    if (isConn) g.connected++
    if (first) g.publishedEver++
    sources.set(key, g)
    const d = s.createdAt.slice(0, 10)
    days.set(d, (days.get(d) ?? 0) + 1)
  }
  return {
    signups: signups.length,
    connected: conn,
    readyFor24h: ready,
    firstPost24h: fast,
    publishedEver: ever,
    bySource: Array.from(sources.values()).sort((a, b) => b.signups - a.signups),
    byDay: Array.from(days.entries()).map(([d, n]) => ({ day: d, signups: n })).sort((a, b) => a.day.localeCompare(b.day)),
  }
}
