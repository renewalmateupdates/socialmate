/**
 * Whether this page is running inside the SocialMate Android app (the
 * Capacitor wrapper in android/, in Play closed testing since May 2026), not a
 * browser.
 *
 * Only the app can take Google's answer back through its own link,
 * studio.socialmate.app://auth/callback: android/.../MainActivity.java turns
 * that link into https://socialmate.studio/auth/callback inside the app's
 * WebView, where the sign-in started. A browser can't open that link at all.
 *
 * The login page tested /Android/i against the user agent, which every Android
 * browser matches. So until Nov 29, 2026, "Continue with Google" on /login sent
 * every Android visitor's Google answer to the app's link, and nobody without
 * the test app was signed in: a returning person was stuck, and a new one got
 * an account with no session (5 of 54 Google signups from Oct 15 to Nov 29).
 *
 * How the app is told apart:
 * - Capacitor's Android bridge gives its WebView `androidBridge`, and the
 *   bridge script defines `Capacitor` with `isNativePlatform()`. A browser
 *   never has either.
 * - An Android WebView says "; wv)" in its user agent. Other apps' in-app
 *   browsers do too, but Google refuses to sign anyone in from a WebView
 *   (disallowed_useragent), so sending them to the app's link loses nothing.
 *   It keeps the app working if the bridge isn't there yet when the button is
 *   pressed.
 *
 * Pure: the caller passes the user agent and the window.
 */
export function isAndroidApp(userAgent: string | undefined, win?: unknown): boolean {
  const w = (win ?? {}) as { androidBridge?: unknown; Capacitor?: { isNativePlatform?: () => boolean } }
  if (w.androidBridge) return true
  try {
    if (w.Capacitor?.isNativePlatform?.() === true) return true
  } catch {
    // A broken bridge is not the app's answer; fall through to the user agent.
  }
  const ua = userAgent ?? ''
  return /Android/i.test(ua) && /;\s*wv\)/.test(ua)
}
