/**
 * Google sign-in through Google Identity Services (GIS), Dec 16, 2026.
 *
 * Supabase's redirect sign-in sends people to Google with Supabase's own
 * client, and Google's screen then reads "Sign in to
 * arwziubvjqfekkpohbbp.supabase.co" (a growth partner flagged it as looking
 * untrustworthy). GIS opens Google's window from socialmate.studio itself, with
 * the "SocialMate Web" client in the SocialMate YouTube Engine project, whose
 * branding is verified, so the window names SocialMate. The ID token it returns
 * goes to /api/auth/google, which signs in with signInWithIdToken and runs the
 * same first-sign-in steps as /auth/callback (finishLinkSignIn).
 *
 * For it to work:
 * - the client's Authorized JavaScript origins hold the page's origin
 *   (https://socialmate.studio is there; a *.vercel.app preview can never be);
 * - Supabase > Auth > Providers > Google lists this client ID (done Dec 15).
 * Anywhere else (the Android app, a preview, the script failing to load) the
 * pages keep the old redirect button.
 */

/** Public by design: Google shows it in every sign-in URL. */
export const GOOGLE_WEB_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  '976460126505-c8rvmmtvhe0ejkk5t6ojpihl11c280gn.apps.googleusercontent.com'

/** Origins the client allows. GIS refuses any other, so don't try there. */
export const GIS_ORIGINS = ['https://socialmate.studio', 'https://www.socialmate.studio', 'http://localhost:3000']

export function gisAllowedOrigin(origin: string): boolean {
  return GIS_ORIGINS.includes(origin)
}

/** A random nonce, hex. The raw one goes to Supabase, its SHA-256 to Google. */
export function randomNonce(bytes = 16): string {
  const buf = new Uint8Array(bytes)
  crypto.getRandomValues(buf)
  return Array.from(buf, b => b.toString(16).padStart(2, '0')).join('')
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

/** What the page sends to /api/auth/google, checked on the server. */
export function parseGoogleSignInBody(body: unknown): { credential: string; nonce: string; redirect: string | null } | null {
  if (!body || typeof body !== 'object') return null
  const { credential, nonce, redirect } = body as Record<string, unknown>
  if (typeof credential !== 'string' || credential.split('.').length !== 3 || credential.length > 8000) return null
  if (typeof nonce !== 'string' || !/^[0-9a-f]{16,128}$/.test(nonce)) return null
  return { credential, nonce, redirect: typeof redirect === 'string' ? redirect : null }
}
