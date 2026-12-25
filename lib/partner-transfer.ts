import type Stripe from 'stripe'

/** A Stripe transfer's id. Anything else typed in is a note of how the money was sent. */
export const isStripeTransfer = (reference: string) => /^tr_[A-Za-z0-9]+$/.test(reference)

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`

/**
 * Why this transfer can't be the one that paid this payout, or null when it is.
 *
 * Payouts are sent by hand, so "paid" is only as true as what the admin types in.
 * A Stripe transfer can be looked up, and it has to be for this amount, to this
 * partner's account (the one they had when they asked, or the one they have now),
 * and not taken back. Throws when Stripe can't be asked: not knowing is never a yes.
 */
export async function transferProblem(
  stripe: Pick<Stripe, 'transfers'>,
  id: string,
  amountCents: number,
  accounts: (string | null | undefined)[],
): Promise<string | null> {
  let t: Stripe.Transfer
  try {
    t = await stripe.transfers.retrieve(id)
  } catch (err) {
    if ((err as { code?: string }).code === 'resource_missing') return 'Stripe has no transfer with that ID.'
    throw err
  }
  const to = typeof t.destination === 'string' ? t.destination : t.destination?.id
  if (t.currency !== 'usd' || t.amount !== amountCents) {
    return `That transfer was for ${t.currency === 'usd' ? dollars(t.amount) : `${t.amount} ${t.currency}`}, and this payout is ${dollars(amountCents)}.`
  }
  if (!to || !accounts.includes(to)) return "That transfer went to a different Stripe account than this partner's."
  if (t.reversed || t.amount_reversed > 0) return 'That transfer was taken back.'
  return null
}
