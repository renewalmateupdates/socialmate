/**
 * True for hosts our servers must never fetch: this machine, private networks,
 * link-local. Asked before we read a link someone gave us (SOMA documents) and
 * before a picture or video link goes to a publisher (lib/publish/post-inputs.ts).
 */
export function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!h || h === 'localhost' || /\.(localhost|local|internal|lan|home|corp)$/.test(h)) return true
  if (h.includes(':')) return true // IPv6 literals: none of these are public pages
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!m) return false
  const [a, b] = [Number(m[1]), Number(m[2])]
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
}

/** An http(s) link to a public host. */
export function isPublicUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  try {
    const u = new URL(raw)
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password && !isBlockedHost(u.hostname)
  } catch {
    return false
  }
}
