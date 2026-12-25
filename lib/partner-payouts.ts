/**
 * Whether partners can ask for their money, and what they read until they can.
 *
 * Closed until three rules are picked: what a refund, a chargeback or a
 * cancellation does to a commission, whether new earnings are held 30 or 60 days,
 * and whether payouts are sent by hand or by Stripe on its own. Every commission is
 * recorded meanwhile, so waiting costs a partner nothing.
 *
 * To open:
 *  1. Write the rules where PAYOUT_NOTE is shown, in Terms section 11, and in
 *     `affiliates.benefit7` and `faq1_a` in all nine files in messages/. The Terms
 *     still say 30 days, and the ledger holds for PAYOUT_HOLD_DAYS (60).
 *  2. Give a partner who skipped Stripe a way back to it: setup is the only place
 *     that offers it, and it opens once.
 *  3. Set PAYOUTS_OPEN to true.
 */
export const PAYOUTS_OPEN: boolean = false

export const PAYOUT_NOTE = "Payouts aren't open yet. Every commission is recorded from the first payment and stays on your dashboard. How long it's held and how it's paid will be published before payouts open."
