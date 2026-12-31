/**
 * Whether this sign-in is the account's first one.
 *
 * Was "created less than 60 seconds ago". That holds for Google sign-up, but an
 * email account is created when the signup form is submitted, and the auth
 * callback runs when the confirmation link is clicked. Every email signup from
 * Aug 1 to Oct 14, 2026 that took longer than a minute to click it (7 people,
 * 61 to 182 seconds) was treated as a returning user: no signup_completed
 * event, no welcome email sequence, and their newsletter choice never saved.
 *
 * Nobody can sign in to an email account before confirming it, so a
 * confirmation in the last 15 minutes means this is the first sign-in.
 *
 * Pure, no imports: the login page imports this file too.
 */
export function isFirstSignIn(
  user: { created_at: string; email_confirmed_at?: string | null },
  now: number = Date.now(),
): boolean {
  const created = Date.parse(user.created_at)
  if (Number.isFinite(created) && now - created < 60_000) return true
  return confirmedWithin(user, 15 * 60_000, now)
}

/**
 * How long after confirming an email a password sign-in can still be the
 * account's first one.
 */
export const FIRST_PASSWORD_SIGN_IN_WINDOW_MS = 24 * 60 * 60_000

/**
 * Whether a password sign-in could be the account's first: the account is
 * brand new or confirmed its email in the last day. Cheap, and safe in the
 * browser: the login page uses it to decide whether to wait for
 * /api/auth/track-login.
 *
 * A first sign-in can skip app/auth/callback. Supabase keeps half of the
 * confirmation link's exchange (the PKCE code verifier) in a cookie in the
 * browser the signup started in. When the link opens anywhere else (the mail
 * app's own browser, a phone after signing up on a laptop, ChatGPT's in-app
 * browser), the callback cannot sign the person in and sends them to /login,
 * and they sign in with their password there. From Oct 15 to Nov 29, 2026 that
 * was 12 of 34 confirmed email signups: no signup_completed event, no welcome
 * emails, and no saved source.
 */
export function mayBeFirstPasswordSignIn(
  user: { created_at: string; email_confirmed_at?: string | null },
  now: number = Date.now(),
): boolean {
  return isFirstSignIn(user, now) || confirmedWithin(user, FIRST_PASSWORD_SIGN_IN_WINDOW_MS, now)
}

/**
 * Whether a password sign-in is the account's first: it could be
 * (mayBeFirstPasswordSignIn) and the first sign-in's steps never ran, which
 * user_settings.welcome_email_sent records. The flag keeps an account that
 * did get through the callback from being welcomed twice.
 */
export function isFirstPasswordSignIn(
  user: { created_at: string; email_confirmed_at?: string | null },
  welcomeSent: boolean,
  now: number = Date.now(),
): boolean {
  return !welcomeSent && mayBeFirstPasswordSignIn(user, now)
}

function confirmedWithin(
  user: { email_confirmed_at?: string | null },
  windowMs: number,
  now: number,
): boolean {
  if (!user.email_confirmed_at) return false
  const confirmed = Date.parse(user.email_confirmed_at)
  return Number.isFinite(confirmed) && now - confirmed >= 0 && now - confirmed < windowMs
}

/**
 * Where app/auth/callback or app/auth/confirm sends someone a link could not
 * sign in, with the reason the sign-in page shows them. The callback used to
 * send everyone to a bare /login, so a person who had just confirmed their
 * email saw a sign-in form and no word about what happened.
 *
 * - `other-browser`: the link carried a code, and this browser has no code
 *   verifier for it (Supabase's `pkce_code_verifier_not_found`). Supabase only
 *   sends a code once the link checks out, so the account is ready: signing in
 *   here works.
 * - `failed`: anything else, such as an expired or already used link (a code,
 *   a token hash, or what Supabase reports in `error` and `error_code`).
 * A visit with no link and no error is sent to /login as before.
 *
 * `redirect` is kept when it is a path on this site (safeRedirectPath), so the
 * sign-in still ends where the link was going.
 */
export function failedLinkPath(params: URLSearchParams, exchangeErrorCode?: string | null): string {
  const hadLink = Boolean(params.get('code') || params.get('token_hash'))
  const reported = Boolean(params.get('error') || params.get('error_code') || params.get('error_description'))
  const out = new URLSearchParams()
  const redirect = safeRedirectPath(params.get('redirect'))
  if (redirect) out.set('redirect', redirect)
  if (hadLink) out.set('link', exchangeErrorCode === 'pkce_code_verifier_not_found' ? 'other-browser' : 'failed')
  else if (reported) out.set('link', 'failed')
  const query = out.toString()
  return query ? `/login?${query}` : '/login'
}

/**
 * A `redirect` value that is a path on this site, or null. Redirects are built
 * with `new URL(value, origin)`, which takes "//other.site" (and "/\other.site",
 * and "/<tab>/other.site", since it drops tabs and newlines) as another host.
 * The callback used to redirect to whatever `?redirect=` held, so a crafted
 * sign-in link could send someone to another site once they were signed in.
 */
export function safeRedirectPath(value: string | null | undefined): string | null {
  if (!value || value[0] !== '/' || value.startsWith('//')) return null
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null
  return value
}

/**
 * Where an email link wants the person to go once signed in. Supabase's
 * templates hand app/auth/confirm the link's `emailRedirectTo` as
 * `redirect_to={{ .RedirectTo }}`: a full address such as
 * https://socialmate.studio/auth/callback?redirect=%2Fpricing. Only the
 * `redirect` inside it is read, and only if it is a path on this site; a
 * `redirect` on the link itself wins. Before Dec 10, 2026 the templates sent
 * neither, so a confirmation always landed on the default page.
 */
export function linkRedirect(params: URLSearchParams): string | null {
  const direct = safeRedirectPath(params.get('redirect'))
  if (direct) return direct
  const outer = params.get('redirect_to')
  if (!outer) return null
  try {
    return safeRedirectPath(new URL(outer).searchParams.get('redirect'))
  } catch {
    return null
  }
}

/**
 * The link types app/auth/confirm accepts, as Supabase's email templates send
 * them: `email` for a signup confirmation or a magic link, `recovery` for a
 * password reset. `signup` and `magiclink` are the older names for `email`.
 */
export const LINK_OTP_TYPES = ['email', 'signup', 'magiclink', 'recovery'] as const
export type LinkOtpType = (typeof LINK_OTP_TYPES)[number]

export function linkOtpType(raw: string | null | undefined): LinkOtpType | null {
  return (LINK_OTP_TYPES as readonly string[]).includes(raw ?? '') ? (raw as LinkOtpType) : null
}

/**
 * What the newsletter box on /signup said when someone pressed "Continue with
 * Google". The form's choice cannot ride along through Google. finishLinkSignIn
 * (lib/sign-in.ts) reads it and records it.
 *
 * The box started ticked until Dec 31, 2026, and the column's default is true, so
 * someone who never saw a box was subscribed. Now only a "yes" subscribes.
 */
export const NEWSLETTER_COOKIE = 'sm_newsletter'

/** Client only: keep the box's answer for 30 minutes, or forget an earlier one (null). */
export function setNewsletterCookie(choice: boolean | null): void {
  document.cookie = choice === null
    ? `${NEWSLETTER_COOKIE}=; path=/; max-age=0; samesite=lax`
    : `${NEWSLETTER_COOKIE}=${choice ? 'yes' : 'no'}; path=/; max-age=1800; samesite=lax`
}
