/**
 * Did someone leave for a platform's sign-in and come back without finishing?
 *
 * A callback always lands with a success or an error. Pressing Back on
 * TikTok's page lands with neither, so the person saw the same button as
 * before with no word on what happened, and nothing was recorded: 3 of the 33
 * people who pressed Connect for TikTok in the 30 days to Dec 21, 2026 ended that way.
 *
 * The note lives in this tab's sessionStorage, so a connect that finishes in
 * another tab or in the platform's app never trips it here.
 */
const KEY = 'sm_connect_left'
export const CONNECT_LEFT_MAX_AGE_MS = 30 * 60 * 1000

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const tabStore = (): Store => sessionStorage

/** Call right before leaving this page for `platform`'s sign-in. */
export function noteConnectLeft(platform: string, store: () => Store = tabStore, now: number = Date.now()): void {
  try { store().setItem(KEY, JSON.stringify({ platform, at: now })) } catch { /* storage refused */ }
}

/** The platform left for, once. Reading it clears it, so a reload says nothing. */
export function takeConnectLeft(store: () => Store = tabStore, now: number = Date.now()): string | null {
  try {
    const raw = store().getItem(KEY)
    if (!raw) return null
    store().removeItem(KEY)
    const { platform, at } = JSON.parse(raw) as { platform?: unknown; at?: unknown }
    if (typeof platform !== 'string' || !/^[a-z]+$/.test(platform)) return null
    if (typeof at !== 'number' || now - at > CONNECT_LEFT_MAX_AGE_MS) return null
    return platform
  } catch {
    return null
  }
}
