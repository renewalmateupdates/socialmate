/**
 * The cookie banner's answer, and what it allows.
 *
 * Until Dec 23, 2026 the answer was saved and Google Analytics never read it:
 * Decline changed nothing, under a banner that said we only used essential
 * cookies. Everything that asks or obeys goes through here now.
 *
 * Analytics starts by default, except where the law wants a yes first (the EU,
 * the EEA, the UK and Switzerland). Where someone is comes from their device's
 * time zone, so nothing is looked up and pages stay cached.
 */
export const CONSENT_KEY = 'cookie_consent'
export type Consent = 'accepted' | 'declined' | null

const CHANGED = 'sm:cookie-consent'
const ASKS_FIRST = /^(Europe\/|Arctic\/Longyearbyen$|Asia\/(Nicosia|Famagusta)$|Africa\/Ceuta$|Atlantic\/(Azores|Canary|Faroe|Faeroe|Madeira|Reykjavik)$)/

export function analyticsAllowed(answer: Consent, timeZone: string): boolean {
  if (answer) return answer === 'accepted'
  return !ASKS_FIRST.test(timeZone)
}

// Holds the answer for this page when the browser refuses storage.
let unsaved: Consent = null

export function readConsent(): Consent {
  try {
    const saved = localStorage.getItem(CONSENT_KEY)
    if (saved === 'accepted' || saved === 'declined') return saved
  } catch { /* storage blocked */ }
  return unsaved
}

/** Save an answer, or null to ask again. */
export function setConsent(answer: Consent): void {
  unsaved = answer
  try {
    if (answer) localStorage.setItem(CONSENT_KEY, answer)
    else localStorage.removeItem(CONSENT_KEY)
  } catch { /* storage blocked: `unsaved` has it */ }
  document.documentElement.toggleAttribute('data-cookie-consent', !!answer)
  window.dispatchEvent(new Event(CHANGED))
}

export function onConsentChange(fn: () => void): () => void {
  window.addEventListener(CHANGED, fn)
  window.addEventListener('storage', fn)
  return () => { window.removeEventListener(CHANGED, fn); window.removeEventListener('storage', fn) }
}

export function analyticsAllowedHere(): boolean {
  // A client's page has its key in the address, and Google would be sent the address.
  if (window.location.pathname?.startsWith('/client/')) return false
  let zone = ''
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '' } catch { /* no zone: treated as outside */ }
  return analyticsAllowed(readConsent(), zone)
}

/** Google's own off switch. Off also stops one already running and removes its cookies. */
export function switchAnalytics(id: string, on: boolean): void {
  (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = !on
  if (on) return
  const host = window.location.hostname.split('.')
  const domains = ['', ...host.map((_, i) => `;domain=.${host.slice(i).join('.')}`)]
  for (const pair of document.cookie.split('; ')) {
    const name = pair.split('=')[0]
    if (name === '_ga' || name.startsWith('_ga_')) domains.forEach(d => { document.cookie = `${name}=;path=/;max-age=0${d}` })
  }
}
