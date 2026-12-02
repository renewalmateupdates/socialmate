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
 * A recorded signup is not a finished first sign-in, though. The steps after
 * the event write other rows, and a refused write or a change that drops a
 * step leaves nothing to see. So an account whose signup was recorded is also
 * checked for what the first sign-in leaves behind (lib/sign-in.ts):
 *   - welcome: `user_settings.welcome_email_sent`, set just before the welcome
 *     sequence is queued;
 *   - source: a `signup_*` value on `user_settings`, when the signup event
 *     itself carries a utm_source or a referrer host;
 *   - newsletter: someone who unticked the box at signup must be stored as
 *     opted out, or the next bulk email reaches a person who said no.
 * These are the rows the code writes, not proof an email arrived: Resend can
 * refuse a send without the flag changing.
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
  /**
   * What the signup form's newsletter box said (`user_metadata.newsletter_opted_in`),
   * null for an account that never saw the box (Google).
   */
  newsletter_choice?: boolean | null
}

export interface SignupCheckFinding {
  id: string
  provider: string
  /** When the account could first be signed in to (usableSince). */
  usableAt: string
}

/** What a recorded signup is missing: see the header. */
export type SignupGapKind = 'welcome' | 'source' | 'newsletter'

export interface SignupGap extends SignupCheckFinding {
  missing: SignupGapKind[]
}

/** What the first sign-in left behind for an account whose signup was recorded. */
export interface SignupFollowUps {
  /** `user_settings.welcome_email_sent` is true. */
  welcomeFlag: boolean
  /** The signup event carries a utm_source or a referrer host. */
  sourceOnEvent: boolean
  /** `user_settings` holds a signup_source, medium, campaign or referrer. */
  sourceSaved: boolean
  /** `user_settings.iris_opt_in`, null when it was never saved. */
  newsletterStored: boolean | null
}

/** The `user_settings` columns the follow-up rules read. */
export interface SignupSettingsRow {
  welcome_email_sent?: boolean | null
  iris_opt_in?: boolean | null
  signup_source?: string | null
  signup_medium?: string | null
  signup_campaign?: string | null
  signup_referrer?: string | null
}

/**
 * True when a signup event says where the visit came from. lib/sign-in.ts
 * puts `utm_source` and `referrer_host` on the event only when it has them, so
 * a direct visitor has neither and nothing is expected to be saved.
 */
export function eventHasSource(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== 'object') return false
  const m = metadata as Record<string, unknown>
  return !!(m.utm_source || m.referrer_host)
}

/** The follow-ups one recorded signup has, from its `user_settings` row (null when there is none). */
export function followUpsFrom(sourceOnEvent: boolean, row: SignupSettingsRow | null | undefined): SignupFollowUps {
  return {
    welcomeFlag: row?.welcome_email_sent === true,
    sourceOnEvent,
    sourceSaved: !!(row?.signup_source || row?.signup_medium || row?.signup_campaign || row?.signup_referrer),
    newsletterStored: typeof row?.iris_opt_in === 'boolean' ? row.iris_opt_in : null,
  }
}

/**
 * The steps a recorded signup is missing. The newsletter rule only looks at the
 * unsafe direction, someone who unticked the box and is not stored as opted
 * out: a person who ticked it and turned it off later is stored as opted out
 * and is not flagged.
 */
export function missingSteps(u: SignupCheckUser, f: SignupFollowUps): SignupGapKind[] {
  const missing: SignupGapKind[] = []
  if (!f.welcomeFlag) missing.push('welcome')
  if (f.sourceOnEvent && !f.sourceSaved) missing.push('source')
  if (u.newsletter_choice === false && f.newsletterStored !== false) missing.push('newsletter')
  return missing
}

export interface SignupCheckResult {
  window: { from: string; to: string }
  checked: number
  recorded: number
  /**
   * Recorded, but a later first sign-in step left nothing behind (the welcome
   * flag, the saved source, a newsletter opt-out). These accounts are in
   * `recorded` too.
   */
  incomplete: SignupGap[]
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
 * Sorts the candidates by whether their signup was recorded, and checks what
 * the recorded ones left behind. `recorded` has an entry for each candidate
 * with a `funnel_signup_completed` event, holding what its first sign-in left
 * behind. The findings carry ids, providers, times and step names only, never
 * an email address: Inngest stores what a step returns.
 */
export function classifySignups(
  candidates: SignupCheckUser[],
  recorded: ReadonlyMap<string, SignupFollowUps>,
  now: number,
): SignupCheckResult {
  const { from, to } = signupCheckWindow(now)
  const result: SignupCheckResult = {
    window: { from: new Date(from).toISOString(), to: new Date(to).toISOString() },
    checked: candidates.length,
    recorded: 0,
    incomplete: [],
    notRecorded: [],
    neverSignedIn: [],
  }
  for (const u of candidates) {
    const finding: SignupCheckFinding = {
      id: u.id,
      provider: u.app_metadata?.provider ?? 'email',
      usableAt: new Date(usableSince(u) ?? Date.parse(u.created_at)).toISOString(),
    }
    const followUps = recorded.get(u.id)
    if (followUps) {
      result.recorded++
      const missing = missingSteps(u, followUps)
      if (missing.length > 0) result.incomplete.push({ ...finding, missing })
      continue
    }
    if (u.last_sign_in_at) result.notRecorded.push(finding)
    else result.neverSignedIn.push(finding)
  }
  return result
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))
const utc = (iso: string) => `${iso.slice(0, 16).replace('T', ' ')} UTC`

const GAP_WORDS: Record<SignupGapKind, string> = {
  welcome: 'the welcome flag (the welcome emails may not have started)',
  source: 'the saved source (the signup event has one, their settings do not)',
  newsletter: 'their newsletter opt-out (they unticked the box at signup, and a bulk email would still reach them)',
}

/** The admin email for a run that found something, or null when every signup was recorded and finished. */
export function signupCheckEmail(result: SignupCheckResult, appUrl: string): { subject: string; html: string } | null {
  const noRecord = result.notRecorded.length + result.neverSignedIn.length
  const flagged = noRecord + result.incomplete.length
  if (flagged === 0) return null
  const link = (id: string) => `<a href="${esc(appUrl)}/admin/users/${esc(id)}">open it</a>`
  const row = (f: SignupCheckFinding) =>
    `<li>${esc(f.provider)} account, usable since ${esc(utc(f.usableAt))}: ${link(f.id)}</li>`
  const gapRow = (f: SignupGap) =>
    `<li>${esc(f.provider)} account, usable since ${esc(utc(f.usableAt))}, missing ${f.missing.map(k => GAP_WORDS[k]).join('; ')}: ${link(f.id)}</li>`
  const accounts = `${flagged} of the ${result.checked} new account${result.checked === 1 ? '' : 's'}`
  const kinds = [
    noRecord > 0 ? `${noRecord} with no signup record` : '',
    result.incomplete.length > 0 ? `${result.incomplete.length} with a later first sign-in step missing` : '',
  ].filter(Boolean).join(', ')
  const parts: string[] = [
    result.incomplete.length === 0
      ? `<p>The daily signup check found ${accounts} with no signup record.</p>`
      : `<p>The daily signup check found ${accounts} with a problem: ${kinds}.</p>`,
  ]
  if (result.incomplete.length > 0) {
    parts.push(
      '<p><strong>Recorded, but a later first sign-in step left nothing behind.</strong> The first sign-in ran, since the signup is recorded, so these are smaller failures: a write that was refused, or a change that dropped a step. A newsletter opt-out that was not saved is the urgent one: fix that account\'s newsletter setting before any bulk email goes out.</p>',
      `<ul>${result.incomplete.map(gapRow).join('')}</ul>`,
    )
  }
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
    subject: result.incomplete.length === 0
      ? `Signup check: ${flagged} new account${flagged === 1 ? '' : 's'} with no signup record`
      : `Signup check: ${flagged} new account${flagged === 1 ? '' : 's'} with a first sign-in problem`,
    html: parts.join('\n'),
  }
}
