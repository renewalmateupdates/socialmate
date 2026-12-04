/**
 * Two-factor sign-in, enforced where the session is used.
 *
 * Until Dec 4, 2026 the six-digit code was only asked for by the /login form.
 * The password alone already makes a session (Supabase calls it "aal1"), so
 * anyone who had it could skip the code by opening an app page directly, and
 * every API route answered them. A session reaches "aal2" once the code has
 * been entered. An account with two-factor on counts as signed in only then.
 *
 * Three places hold the rule:
 *  - the server asks who is calling with getSignedInUser() (every API route and
 *    server page; scripts/test-two-factor.mjs fails on a bare getUser());
 *  - proxy.ts sends app pages back to the code screen;
 *  - the database refuses rows (supabase/two_factor_dec2026.sql).
 *
 * Used by the browser and the server. One import, so the test can load it.
 */
import { AuthError, type UserResponse } from '@supabase/supabase-js'

/** The error code Supabase itself uses for "enter your code first". */
export const SECOND_FACTOR_CODE = 'insufficient_aal'

type MaybeUser = { factors?: ReadonlyArray<{ status?: string }> | null } | null | undefined

/** Two-factor is on once a factor is verified. A half-finished setup is not. */
export function hasVerifiedFactor(user: MaybeUser): boolean {
  return user?.factors?.some(f => f.status === 'verified') ?? false
}

/**
 * The session's assurance level, read from its access token. Only trust it for a
 * token Supabase has just accepted (getUser), since this does not check the
 * signature.
 */
export function tokenAal(accessToken: string | null | undefined): string | null {
  const payload = accessToken?.split('.')[1]
  if (!payload) return null
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')))
    return typeof claims?.aal === 'string' ? claims.aal : null
  } catch {
    return null
  }
}

/** True when this person has two-factor on and this session has not passed it. */
export function needsSecondFactor(user: MaybeUser, accessToken: string | null | undefined): boolean {
  return hasVerifiedFactor(user) && tokenAal(accessToken) !== 'aal2'
}

type AuthClient = {
  auth: {
    getUser(): Promise<UserResponse>
    getSession(): Promise<{ data: { session: { access_token: string } | null } }>
  }
}

/**
 * supabase.auth.getUser(), except that someone who still has to enter their code
 * comes back as signed out, with SECOND_FACTOR_CODE on the error.
 *
 * Almost nobody has two-factor on, and for them this is getUser() and nothing
 * more: the factors come back with the user, and the token is only read when
 * there is a verified one.
 *
 * `bearer` is for the routes that take the token from the Authorization header
 * instead of the cookies.
 */
export async function getSignedInUser(supabase: AuthClient, bearer?: string | null): Promise<UserResponse> {
  const result = await supabase.auth.getUser()
  const user = result.data.user
  if (!user || !hasVerifiedFactor(user)) return result

  const token = bearer ?? (await supabase.auth.getSession()).data.session?.access_token
  if (tokenAal(token) === 'aal2') return result

  return { data: { user: null }, error: new AuthError('Two-factor code required', 401, SECOND_FACTOR_CODE) }
}
