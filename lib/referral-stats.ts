/**
 * What a person's referral screens count, worked out in one place from their
 * `referral_conversions` rows. No server code in here: /affiliate, /referral and
 * Settings use it in the browser.
 */

/** Someone they referred who pays now. 'locked' is one still in their first 60 days. */
export const PAYING_STATUSES: string[] = ['locked', 'eligible', 'paid']

// The webhook adds 100 credits at every fifth paying referral.
const CREDITS_EVERY = 5
const CREDITS_EACH = 100

export function countReferrals(rows: { status?: string | null }[]) {
  const paying = rows.filter(r => PAYING_STATUSES.includes(r.status ?? '')).length
  return {
    total: rows.length,
    paying,
    credits: Math.floor(paying / CREDITS_EVERY) * CREDITS_EACH,
  }
}
