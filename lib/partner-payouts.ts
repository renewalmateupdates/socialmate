/**
 * The payout rules Joshua picked on Dec 31, 2026, and the one place they are said:
 *
 *  1. A payment that is refunded or charged back cancels its commission
 *     (lib/partner-refunds.ts). Canceling a plan only stops the next ones.
 *  2. A commission is held PAYOUT_HOLD_DAYS from the payment.
 *  3. A partner asks, and the admin reviews it and sends the money by hand.
 *
 * Terms section 11, the partner agreement and `affiliates.benefit7` and `faq1_a` in
 * all nine files in messages/ say the same; scripts/test-partner-payouts.mjs holds
 * them to it. Setting PAYOUTS_OPEN to false stops requests, approvals and sending,
 * and never stops a commission from being recorded.
 */
export const PAYOUTS_OPEN: boolean = true

export const PAYOUT_HOLD_DAYS = 60
export const MIN_PAYOUT_CENTS = 2500

const MINIMUM = `$${MIN_PAYOUT_CENTS / 100}`

export const REFUND_NOTE = 'If a payment is refunded or charged back, its commission is canceled. If that commission was already paid to you, it comes off your next ones.'
const RULES = `Each commission is held for ${PAYOUT_HOLD_DAYS} days after the payment. After that, you can request a payout from your partner dashboard once you have ${MINIMUM} or more. We review every request and send it by hand.`
const CLOSED = `Payouts are paused right now. Every commission is still recorded and stays on your dashboard.`

export const PAYOUT_NOTE = PAYOUTS_OPEN ? RULES : CLOSED

/**
 * A US partner who has earned this much sends a W-9 before the next payout. Ours
 * to choose: the IRS asks for a 1099 from $2,000 a year since 2026, and the form is
 * easier to get before money is waiting on it. Nothing is ever taken automatically.
 */
export const TAX_FORM_FROM_CENTS = 60_000
export const TAX_FORM_NOTE = `Partners in the US send a W-9 once their commissions reach $${TAX_FORM_FROM_CENTS / 100}. Payouts wait until we have it. Outside the US, email us instead.`
export const needsTaxForm = (earnedCents: number, sent: boolean | null | undefined) => earnedCents >= TAX_FORM_FROM_CENTS && !sent
