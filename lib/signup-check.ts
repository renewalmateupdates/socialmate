/**
 * The daily signup check (lib/inngest-signup-check.ts): every account that
 * became usable in the last day should have its signup recorded.
 *
 * Why it exists: on Nov 29, 2026, two bugs had kept new accounts from being
 * recorded for weeks, and neither showed up as an error anywhere anyone looked.
 * 12 of 34 email signups since mid-October opened their confirmation link in
 * another browser, so the first sign-in steps never ran (#864). And "Continue
 * with Google" on Android sent people to the Play test app's link, so their
 * session never started (#869). Both were found by diffing auth users against
 * `funnel_signup_completed` by hand. This runs that diff every day, so the next
 * way in that skips the first sign-in steps shows up within a day.
 *
 * Pure, no imports: scripts/test-signup-check.mjs runs it directly.
 */

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/**
 * How long an account gets, after it can first be signed in to, before it is
 * checked. Confirming, signing in and the bookkeeping in after() take seconds,
 * so two hours is a wide margin; younger accounts wait for the next run.
 */
export const GRACE_MS = 2 * HOUR_MS

export interface SignupCheckUser {
  id: string
  email?: string | null
  created_at: string
  email_confirmed_at?: string | null
  last_sign_in_at?: string | null
  app_metadata?: { provider?: string } | null
}

export interface SignupCheckFinding {
  id: string
  provider: string
  /** When the account could first be signed in to (usableSince). */
  usableAt: string
}

export interface SignupCheckResult {
  window: { from: string; to: string }
  checked: number
  recorded: number
  /**
   * Signed in at least once, but no signup was recorded: a way in that skipped
   * the first sign-in steps, so no welcome emails and no saved source (#864's
   * shape).
   */
  notRecorded: SignupCheckFinding[]
  /**
   * Never signed in at all: the session never started (#869's shape), or the
   * person confirmed and never came back.
   */
  neverSignedIn: SignupCheckFinding[]
}

/**
 * The accounts one run checks: those that could first be signed in to during
 * the 24 hours ending GRACE_MS before the start of the current hour, as
 * (from, to]. Runs a day apart get windows that meet exactly, even when a run
 * starts a few minutes late or retries within the hour, so no account is
 * checked twice or skipped.
 */
export function signupCheckWindow(now: number): { from: number; to: number } {
  const to = Math.floor(now / HOUR_MS) * HOUR_MS - GRACE_MS
  return { from: to - DAY_MS, to }
}

/**
 * When an account could first be signed in to: an email account once it
 * confirmed, an OAuth account (Google) once it was created. Null for an email
 * account that hasn't confirmed, which nobody can sign in to yet.
 */
export function usableSince(u: SignupCheckUser): number | null {
  const confirmed = u.email_confirmed_at ? Date.parse(u.email_confirmed_at) : NaN
  if (Number.isFinite(confirmed)) return confirmed
  if ((u.app_metadata?.provider ?? 'email') === 'email') return null
  const created = Date.parse(u.created_at)
  return Number.isFinite(created) ? created : null
}

/** The outside accounts in this run's window (internal and reviewer logins left out). */
export function signupCheckCandidates(
  users: SignupCheckUser[],
  isInternal: (email: string | null | undefined) => boolean,
  now: number,
): SignupCheckUser[] {
  const { from, to } = signupCheckWindow(now)
  return users.filter(u => {
    if (isInternal(u.email)) return false
    const at = usableSince(u)
    return at !== null && at > from && at <= to
  })
}

/**
 * Sorts the candidates by whether their signup was recorded. `recordedIds`
 * holds the candidates with a `funnel_signup_completed` event. The findings
 * carry ids, providers and times only, never an email address: Inngest stores
 * what a step returns.
 */
export function classifySignups(
  candidates: SignupCheckUser[],
  recordedIds: ReadonlySet<string>,
  now: number,
): SignupCheckResult {
  const { from, to } = signupCheckWindow(now)
  const result: SignupCheckResult = {
    window: { from: new Date(from).toISOString(), to: new Date(to).toISOString() },
    checked: candidates.length,
    recorded: 0,
    notRecorded: [],
    neverSignedIn: [],
  }
  for (const u of candidates) {
    if (recordedIds.has(u.id)) {
      result.recorded++
      continue
    }
    const finding: SignupCheckFinding = {
      id: u.id,
      provider: u.app_metadata?.provider ?? 'email',
      usableAt: new Date(usableSince(u) ?? Date.parse(u.created_at)).toISOString(),
    }
    if (u.last_sign_in_at) result.notRecorded.push(finding)
    else result.neverSignedIn.push(finding)
  }
  return result
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))
const utc = (iso: string) => `${iso.slice(0, 16).replace('T', ' ')} UTC`

/** The admin email for a run that found something, or null when every signup was recorded. */
export function signupCheckEmail(result: SignupCheckResult, appUrl: string): { subject: string; html: string } | null {
  const flagged = result.notRecorded.length + result.neverSignedIn.length
  if (flagged === 0) return null
  const row = (f: SignupCheckFinding) =>
    `<li>${esc(f.provider)} account, usable since ${esc(utc(f.usableAt))}: <a href="${esc(appUrl)}/admin/users/${esc(f.id)}">open it</a></li>`
  const parts: string[] = [
    `<p>Yesterday's signup check found ${flagged} of the ${result.checked} new account${result.checked === 1 ? '' : 's'} with no signup record.</p>`,
  ]
  if (result.notRecorded.length > 0) {
    parts.push(
      '<p><strong>Signed in, but never recorded.</strong> Some way in skipped the first sign-in steps, so these got no welcome emails and no saved source. This is how the other-browser confirmations looked before #864.</p>',
      `<ul>${result.notRecorded.map(row).join('')}</ul>`,
    )
  }
  if (result.neverSignedIn.length > 0) {
    parts.push(
      '<p><strong>Never signed in at all.</strong> Either their session never started (how Android Google sign-ins looked before #869), or they confirmed and never came back. One now and then is normal; several in a day is not.</p>',
      `<ul>${result.neverSignedIn.map(row).join('')}</ul>`,
    )
  }
  parts.push(
    `<p>Checked accounts that could first sign in between ${esc(utc(result.window.from))} and ${esc(utc(result.window.to))}. Internal and reviewer logins are left out. This email only comes when something is off.</p>`,
  )
  return {
    subject: `Signup check: ${flagged} new account${flagged === 1 ? '' : 's'} with no signup record`,
    html: parts.join('\n'),
  }
}
