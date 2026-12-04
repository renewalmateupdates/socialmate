/**
 * /login sends a signed-in visitor on. If the page they were sent to bounces
 * them straight back (its check disagrees with the browser's: a stale cookie, a
 * 401 from an API), forwarding again would loop, so a second arrival within a
 * few seconds shows the form instead.
 *
 * Pure, no imports: scripts/test-sign-in-screens.mjs loads it on its own.
 */
export const LOGIN_FORWARD_KEY = 'sm_login_forwarded'
export const LOGIN_FORWARD_LOOP_MS = 15_000

type ForwardStore = { getItem(key: string): string | null; setItem(key: string, value: string): void }

/** True when this arrival may be sent on, and remembers that it was. */
export function claimLoginForward(store: () => ForwardStore, now: number = Date.now()): boolean {
  try {
    const last = Number(store().getItem(LOGIN_FORWARD_KEY))
    if (last > 0 && now >= last && now - last < LOGIN_FORWARD_LOOP_MS) return false
    store().setItem(LOGIN_FORWARD_KEY, String(now))
    return true
  } catch {
    // No storage means no way to notice a loop, so don't risk one.
    return false
  }
}
