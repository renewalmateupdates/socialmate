/**
 * Our own count of visits and page speed (Dec 31, 2026).
 *
 * Vercel counted both until SocialMate moved to Railway on Dec 30. Google Analytics only
 * sees people who accept cookies. This sets no cookie and keeps no address: a visitor is a
 * code made from the day, the address and the browser, so the same person has a new one
 * tomorrow and nothing here can be followed from day to day.
 *
 * Pure, so scripts/test-visits.mjs can run it. app/api/visit/route.ts writes the rows,
 * lib/visit-summary.ts reads them.
 */
export const PAGE_VIEW_EVENT = 'page_view'
export const PAGE_SPEED_EVENT = 'page_speed'
/** Rows older than this are deleted (app/api/cron/host-use). The Privacy Policy says so. */
export const VISIT_DAYS_KEPT = 90

export interface View {
  v: string
  path: string
  from: string | null
  country: string | null
  device: string
  browser: string
  os: string
}

export const VITALS = ['ttfb', 'fcp', 'lcp', 'inp', 'cls'] as const
export type Vital = (typeof VITALS)[number]
export type Speed = { path: string; device: string; country: string | null } & Partial<Record<Vital, number>>

/** Screens that are ours, and the ones whose address carries a secret. */
const NOT_COUNTED = /^\/(admin|auth|api)(\/|$)/
/** What follows these is a person's own code or name, or an invitation nobody else should hold. */
const PERSONAL = /^\/(l|invite|join|refer|z|creator|r|unsubscribe|share|review|approve|portal|client)\/[^/]+/

/** The page as it is counted, or null when it isn't. Never a query, an id or a token. */
export function pageOf(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return null
  let path = raw.split(/[?#]/)[0].toLowerCase().slice(0, 200)
  if (path.length > 1) path = path.replace(/\/+$/, '')
  if (!path) path = '/'
  if (NOT_COUNTED.test(path) || !/^[/a-z0-9._~%@-]+$/.test(path)) return null
  path = path.replace(PERSONAL, (_, first: string) => `/${first}/[name]`)
  return path.split('/').map(part => (isId(part) ? '[id]' : part)).join('/')
}

/** A number, a uuid, or a long run of letters and digits. A blog post's name has hyphens and words. */
function isId(part: string): boolean {
  if (part.startsWith('[')) return false
  return /^\d+$/.test(part) || /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(part) || (part.length >= 16 && !part.includes('-')) || /[%@]/.test(part)
}

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|go-http|java\/|phantom|puppeteer|playwright|facebookexternalhit|embedly|scrap/i

/** Browsers that say they are a program. One that pretends to be a person still gets counted. */
export const isBot = (ua: string): boolean => !ua || BOT.test(ua)

export function browserOf(ua: string): { device: string; browser: string; os: string } {
  const os = /iPhone|iPod/.test(ua) ? 'iOS' : /iPad/.test(ua) ? 'iPadOS' : /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'ChromeOS'
    : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Other'
  const device = os === 'iPadOS' || (os === 'Android' && !/Mobile/.test(ua)) ? 'Tablet' : os === 'iOS' || os === 'Android' || /Mobile/.test(ua) ? 'Phone' : 'Computer'
  const browser = /musical_ly|TikTok|BytedanceWebview/i.test(ua) ? 'TikTok app' : /Instagram/.test(ua) ? 'Instagram app' : /FBAN|FBAV/.test(ua) ? 'Facebook app'
    : /EdgA?\/|EdgiOS/.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Other'
  return { device, browser, os }
}

const OURS = /(^|\.)socialmate\.studio$|^localhost$|^127\.0\.0\.1$/

/** Where a visit came from: the tag on the link, or the site that sent it. Null when nobody said. */
export function cameFrom(tag: unknown, referrer: unknown): string | null {
  if (typeof tag === 'string' && /^[\w.\- ]{1,40}$/.test(tag.trim())) return tag.trim().toLowerCase()
  if (typeof referrer !== 'string' || !referrer) return null
  try {
    const host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '')
    return host && !OURS.test(host) ? host.slice(0, 80) : null
  } catch { return null }
}

/** Cloudflare's two letters. XX is "unknown" and T1 is Tor. */
export const countryOf = (raw: string | null): string | null => (raw && /^[A-Z]{2}$/.test(raw) && raw !== 'XX' ? raw : null)

/** Anything past these is a tab left asleep or a made-up number, not a page. */
const MOST: Record<Vital, number> = { ttfb: 60_000, fcp: 60_000, lcp: 60_000, inp: 60_000, cls: 10 }

export function vitalsOf(raw: unknown): Partial<Record<Vital, number>> | null {
  if (!raw || typeof raw !== 'object') return null
  const out: Partial<Record<Vital, number>> = {}
  for (const k of VITALS) {
    const n = (raw as Record<string, unknown>)[k]
    if (typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= MOST[k]) out[k] = k === 'cls' ? Math.round(n * 1000) / 1000 : Math.round(n)
  }
  return Object.keys(out).length ? out : null
}

/**
 * Room for one more row. The address is open to anyone, so one visitor gets this many a day
 * and everyone together that many, and the rest are dropped. Held in memory: there is one server.
 */
export function makeRoom(perVisitor = 400, inAll = 20_000) {
  let day = '', all = 0
  let seen = new Map<string, number>()
  return (visitor: string, today: string): boolean => {
    if (today !== day) { day = today; all = 0; seen = new Map() }
    const mine = (seen.get(visitor) ?? 0) + 1
    if (mine > perVisitor || all >= inAll) return false
    seen.set(visitor, mine)
    all++
    return true
  }
}
