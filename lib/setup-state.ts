/**
 * What setup (/onboarding) remembers between page loads, and how a platform's
 * consent screen brings the person back into it.
 *
 * Setup used to open each consent screen in a new tab and keep its place in
 * React state. On a phone people carried on in the new tab, and the old one
 * reloaded or was reopened at step 1. On Dec 3, 2026 a TikTok signup added a
 * video, ended up back at "Welcome", connected TikTok a second time and never
 * posted. Now the consent screen opens in the same tab, the place is saved in
 * localStorage, and a short cookie tells proxy.ts to send the connect callback's
 * /accounts landing back to setup.
 */

export const SETUP_STORAGE_KEY = 'sm_setup_v1'
export const SETUP_TTL_MS = 24 * 60 * 60 * 1000

/** Holds the platform being connected from setup. Read by proxy.ts. */
export const SETUP_RETURN_COOKIE = 'sm_setup_return'
export const SETUP_RETURN_MAX_AGE_SECONDS = 30 * 60
/** The same, for a connect started from a post in Compose (components/ConnectHere.tsx). */
export const COMPOSE_RETURN_COOKIE = 'sm_compose_return'

/** Query keys setup reads on its way back in, and strips once read. */
export const SETUP_RETURN_PARAMS = ['connected', 'connect_error', 'limit', 'plan', 'until']

export interface SetupSnapshot {
  userId: string
  savedAt: number
  /** 1 to 4. Step 5 saves everything for good, so nothing is kept after it. */
  step: number
  name: string
  goal: string | null
  irisOptIn: boolean
  irisTouched: boolean
  platform: string
  connected: boolean
  quickMode: boolean
  post: string
  date: string
  time: string
}

/** Client only: ask the next connect callback to come back to setup. */
export function setSetupReturnCookie(platform: string): void {
  clearComposeReturnCookie()
  document.cookie = `${SETUP_RETURN_COOKIE}=${platform}; path=/; max-age=${SETUP_RETURN_MAX_AGE_SECONDS}; samesite=lax`
}

export function clearSetupReturnCookie(): void {
  document.cookie = `${SETUP_RETURN_COOKIE}=; path=/; max-age=0; samesite=lax`
}

/** Client only: bring the next connect callback back to the post in Compose. Only one page is waiting at a time. */
export function setComposeReturnCookie(platform: string): void {
  clearSetupReturnCookie()
  document.cookie = `${COMPOSE_RETURN_COOKIE}=${platform}; path=/; max-age=${SETUP_RETURN_MAX_AGE_SECONDS}; samesite=lax`
}

export function clearComposeReturnCookie(): void {
  document.cookie = `${COMPOSE_RETURN_COOKIE}=; path=/; max-age=0; samesite=lax`
}

function readReturnCookie(name: string, cookies: string): string | null {
  const match = new RegExp(`(?:^|;\\s*)${name}=([a-z]+)`).exec(cookies)
  return match ? match[1] : null
}
export const readSetupReturnCookie = (cookies: string) => readReturnCookie(SETUP_RETURN_COOKIE, cookies)

/** Where the page that is waiting for `platform` wants it sent once it is connected, or null. */
export function waitingPage(platform: string, cookies: string): '/onboarding' | '/compose' | null {
  if (readReturnCookie(SETUP_RETURN_COOKIE, cookies) === platform) return '/onboarding'
  if (readReturnCookie(COMPOSE_RETURN_COOKIE, cookies) === platform) return '/compose'
  return null
}

/** Client only. Private browsing can refuse storage; setup works without it. */
export function readStoredSetup(): string | null {
  try { return localStorage.getItem(SETUP_STORAGE_KEY) } catch { return null }
}

export function writeStoredSetup(snapshot: SetupSnapshot): void {
  try { localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(snapshot)) } catch { /* storage refused */ }
}

export function clearStoredSetup(): void {
  try { localStorage.removeItem(SETUP_STORAGE_KEY) } catch { /* storage refused */ }
}

const SETUP_DONE_KEY = 'sm_setup_done'

/**
 * Setup finished in this tab. Pressing Back from the Dashboard or Video Studio
 * opens setup again for a moment before it sends the person on, which counted 8
 * of 35 finishers as starting over (Dec 2026) and flashed "Welcome" at them.
 */
export function markSetupDone(): void {
  try { sessionStorage.setItem(SETUP_DONE_KEY, '1') } catch { /* storage refused */ }
}

export function readSetupDone(): boolean {
  try { return sessionStorage.getItem(SETUP_DONE_KEY) === '1' } catch { return false }
}

/**
 * Where setup goes once a platform is connected: a step, or Video Studio.
 *
 * TikTok takes a video, so there is no first post to write here. Its people got
 * two more screens and a button to the Studio, and in the 10 days to Dec 21,
 * 2026 nine who had connected TikTok stopped on them. /accounts has sent
 * TikTok straight to the Studio since October for the same reason. A post carried
 * over from a free tool still goes through the last step, which opens it.
 *
 * "Skip to connecting" skips to connecting, not past the first post: those people
 * were never asked for one (until Dec 23, 2026).
 */
export function nextAfterConnect(platform: string, hasToolDraft: boolean): 'studio' | 4 {
  if (platform === 'tiktok' && !hasToolDraft) return 'studio'
  return 4
}

/** The saved place, when it belongs to this person and is under a day old. */
export function parseSetupSnapshot(raw: string | null | undefined, userId: string, now: number): SetupSnapshot | null {
  if (!raw) return null
  try {
    const s = JSON.parse(raw) as Partial<SetupSnapshot>
    if (!s || typeof s !== 'object' || s.userId !== userId) return null
    if (typeof s.savedAt !== 'number' || now - s.savedAt > SETUP_TTL_MS) return null
    if (!Number.isInteger(s.step) || (s.step as number) < 1 || (s.step as number) > 4) return null
    const text = (v: unknown) => (typeof v === 'string' ? v : '')
    return {
      userId,
      savedAt:     s.savedAt,
      step:        s.step as number,
      name:        text(s.name),
      goal:        typeof s.goal === 'string' ? s.goal : null,
      irisOptIn:   s.irisOptIn === true,
      irisTouched: s.irisTouched === true,
      platform:    text(s.platform),
      connected:   s.connected === true,
      quickMode:   s.quickMode === true,
      post:        text(s.post),
      date:        text(s.date),
      time:        text(s.time),
    }
  } catch {
    return null
  }
}

/**
 * Where to send a connect callback's landing page, or null to leave it alone.
 *
 * `cookie` is the platform setup asked to connect. Only that platform's result
 * goes back to setup. A Discord success stays on /accounts, because the person
 * still has to pick a channel there; the page sends them back afterwards.
 */
export function setupReturnPath(pathname: string, params: URLSearchParams, cookie: string | null | undefined, page: '/onboarding' | '/compose' = '/onboarding'): string | null {
  if (pathname !== '/accounts' || !cookie || !/^[a-z]+$/.test(cookie)) return null

  const success = params.get('success')
  if (success === `${cookie}_connected`) {
    return cookie === 'discord' ? null : `${page}?connected=${cookie}`
  }

  const error = params.get('error')
  if (!error || !error.startsWith(`${cookie}_`)) return null
  const back = new URLSearchParams({ connect_error: error })
  for (const key of ['limit', 'plan', 'until']) {
    const value = params.get(key)
    if (value) back.set(key, value)
  }
  return `${page}?${back.toString()}`
}
