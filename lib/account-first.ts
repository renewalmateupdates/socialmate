/**
 * An account comes first (Joshua, Dec 23, 2026): the clip maker, every free
 * tool and the guide PDFs are free, and all of them need a free account. The
 * pages themselves stay open to read, so search engines and AI can still send
 * people to them.
 *
 * Someone who signs up from one of these goes straight back to it. Setup waits:
 * the Dashboard still opens it, and they came to finish something.
 *
 * Pure, no imports: used by the sign-in callback, the gates and the tests.
 */

/** Pages a brand-new account may land on before setup. */
const BEFORE_SETUP = [/^\/clips(?:[?#]|$)/, /^\/tools(?:\/[a-z0-9-]+)?(?:[?#]|$)/, /^\/guides(?:\/[a-z0-9-]+)?(?:[?#]|$)/,
  // An invited partner signs the agreement; setting up posting is for later, if ever.
  /^\/partners\/onboarding(?:[?#]|$)/]

/** The page to send a new account back to, or null when setup comes first. */
export function beforeSetup(path: string | null): string | null {
  return path && BEFORE_SETUP.some(p => p.test(path)) ? path : null
}

/** `from=back` makes the sign-up page say they come straight back. */
export const signUpFor = (path: string) => `/signup?redirect=${encodeURIComponent(path)}&from=back`
export const signInFor = (path: string) => `/login?redirect=${encodeURIComponent(path)}`

/** Where someone lands after signing up for a tool: the clip maker's home is inside the app. */
export const afterSignUp = (href: string) => (href === '/tools/clip-maker' ? '/clips' : href)

/**
 * The top menu's two links. On a tool's page they come back to that tool: of 13
 * people who signed up from the clip maker by Jan 2, 2027, three used the menu,
 * landed in setup and never saw the clip maker.
 */
export function menuLinks(pathname: string | null): { signup: string; login: string } {
  if (!pathname || !/^\/tools\/[a-z0-9-]+$/.test(pathname)) return { signup: '/signup', login: '/login' }
  const back = afterSignUp(pathname)
  return { signup: signUpFor(back), login: signInFor(back) }
}

/**
 * Supabase's session cookie, whole or in pieces (.0, .1). It only decides what
 * is drawn first; the account is checked with Supabase right after.
 */
export const hasSessionCookie = (cookies: string) => /(?:^|;\s*)sb-[a-z0-9-]+-auth-token(?:\.\d+)?=/i.test(cookies)

/**
 * next.config.ts: a guide PDF opened without a session goes to sign-up. The
 * cookie is named after the Supabase project, so it is read from the address.
 */
export function pdfGateRules(supabaseUrl: string | undefined) {
  const project = /^https:\/\/([a-z0-9]+)\.supabase\.co/i.exec(supabaseUrl ?? '')?.[1]
  if (!project) return []
  const cookie = `sb-${project}-auth-token`
  return [{
    source: '/downloads/:file*',
    missing: [{ type: 'cookie' as const, key: cookie }, { type: 'cookie' as const, key: `${cookie}.0` }],
    destination: signUpFor('/guides#downloads'),
    permanent: false,
  }]
}
