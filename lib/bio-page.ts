// What a Link in Bio page may hold, checked on the server before it is saved
// (app/api/bio/page/route.ts) and again when a visitor opens it (app/l/[slug]).
//
// The page used to save straight from the browser, naming a `name` column the
// table does not have and leaving out `username`, which it requires. So no bio
// page was ever saved, from launch until Dec 24, 2026, and the page's own
// "Failed to save" message was the only sign. Pure, with no imports, so
// scripts/test-bio-page.mjs can run it.

export interface BioLink {
  id: string
  title: string
  url: string
  active: boolean
  type?: string
}

export interface BioFields {
  display_name: string
  bio: string
  slug: string
  username: string
  avatar_url: string
  theme: string
  btn_style: string
  links: BioLink[]
  socials: Record<string, string>
}

export const BIO_THEMES = ['white', 'black', 'gray', 'blue', 'purple', 'green', 'sunset', 'rose', 'slate', 'amber', 'neon', 'lavender', 'sand', 'crimson']
export const BIO_BUTTONS = ['rounded', 'pill', 'square']
export const MAX_BIO_LINKS = 50

// Names that would read as us, or as a page we run.
const RESERVED = new Set(['socialmate', 'admin', 'official', 'support', 'help', 'billing', 'security', 'staff', 'login', 'signup'])
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])$/
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

// Where a bare @handle lives. Discord needs an invite link and Mastodon a server, so neither is here.
const PROFILE: Record<string, { label: string; base?: string }> = {
  instagram: { label: 'Instagram', base: 'https://instagram.com/' },
  twitter:   { label: 'X',         base: 'https://x.com/' },
  bluesky:   { label: 'Bluesky',   base: 'https://bsky.app/profile/' },
  mastodon:  { label: 'Mastodon' },
  linkedin:  { label: 'LinkedIn',  base: 'https://linkedin.com/in/' },
  tiktok:    { label: 'TikTok',    base: 'https://tiktok.com/@' },
  youtube:   { label: 'YouTube',   base: 'https://youtube.com/@' },
  discord:   { label: 'Discord' },
  telegram:  { label: 'Telegram',  base: 'https://t.me/' },
  pinterest: { label: 'Pinterest', base: 'https://pinterest.com/' },
}

/**
 * The address a button should open, or null when it wouldn't open anything.
 * People type "mysite.com" and "me@mysite.com", and a browser reads the first
 * as a page on our own site. Only web, mail and phone links get through, so a
 * page can never carry a script.
 */
export function openableUrl(raw: unknown): string | null {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text || text.length > 2000 || /\s/.test(text)) return null
  if (/^mailto:[^@/]+@[^@/]+\.[^@/]+$/i.test(text) || /^tel:\+?[\d().-]{3,}$/i.test(text)) return text
  if (/^[^@/:?#]+@[^@/:?#]+\.[^@/:?#]+$/.test(text)) return `mailto:${text}`
  let url: URL
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`) } catch { return null }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username || url.password || !/\.[a-z0-9-]{2,}$/i.test(url.hostname)) return null
  return url.href
}

/** links.yourbrand.com, or null. Takes a pasted https:// address too. */
export function cleanDomain(raw: unknown): string | null {
  const host = (typeof raw === 'string' ? raw : '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/\.$/, '')
  if (host.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(host)) return null
  return /(^|\.)(socialmate\.studio|vercel\.app|vercel\.com|fly\.dev|up\.railway\.app)$/.test(host) ? null : host
}

/** The host a request came in on, when it is somebody's own domain and not ours. */
export function customHost(host: string | null | undefined): string | null {
  return cleanDomain((host ?? '').replace(/:\d+$/, ''))
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Everything the page can hold, cleaned, or the one thing to fix in words a person can act on. */
export function cleanBioPage(input: unknown): { page: BioFields; error?: undefined } | { page?: undefined; error: string } {
  const body = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>

  const display_name = text(body.name, 80)
  if (!display_name) return { error: 'Add a display name first.' }

  const slug = text(body.slug, 80).toLowerCase()
  if (!SLUG.test(slug)) return { error: 'Your page URL needs 2 to 40 letters, numbers or dashes.' }
  if (RESERVED.has(slug)) return { error: 'That page URL is reserved. Pick another one.' }

  const avatar = text(body.avatar_url, 2000)
  const avatar_url = avatar ? openableUrl(avatar) : ''
  if (avatar_url === null || avatar_url.startsWith('mailto:')) return { error: 'That picture link doesn’t open. Paste the full address of an image.' }

  const links: BioLink[] = []
  const used = new Set<string>()
  for (const raw of Array.isArray(body.links) ? body.links : []) {
    const l = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const title = text(l.title, 100)
    const typed = text(l.url, 2000)
    if (!title && !typed) continue // the empty row the page starts with
    if (!title) return { error: `Give the link to ${typed.slice(0, 40)} a button label.` }
    if (!typed) return { error: `Add an address for “${title}”, or remove it.` }
    const url = openableUrl(typed)
    if (!url) return { error: `The address for “${title}” doesn’t open. Check it and save again.` }
    // Clicks are counted by this id, in a column that only takes a UUID.
    const id = typeof l.id === 'string' && UUID.test(l.id) && !used.has(l.id) ? l.id : crypto.randomUUID()
    used.add(id)
    links.push({ id, title, url, active: l.active !== false, type: text(l.type, 20) || 'custom' })
  }
  if (links.length > MAX_BIO_LINKS) return { error: `A page can hold ${MAX_BIO_LINKS} links.` }

  const socials: Record<string, string> = {}
  const typedSocials = (body.socials && typeof body.socials === 'object' ? body.socials : {}) as Record<string, unknown>
  for (const [key, { label, base }] of Object.entries(PROFILE)) {
    const value = text(typedSocials[key], 500)
    if (!value) continue
    const url = base && /^@[\w.-]+$/.test(value) ? base + value.slice(1) : openableUrl(value)
    if (!url || url.startsWith('mailto:')) return { error: `Paste the full link to your ${label} page.` }
    socials[key] = url
  }

  return {
    page: {
      display_name, bio: text(body.bio, 150), slug, username: slug, avatar_url,
      theme: BIO_THEMES.includes(body.theme as string) ? (body.theme as string) : 'white',
      btn_style: BIO_BUTTONS.includes(body.btn_style as string) ? (body.btn_style as string) : 'rounded',
      links, socials,
    },
  }
}
