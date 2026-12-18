// The one-month Pro pass (Dec 18, 2026).
//
// A pass is a Pro Monthly subscription that is told not to renew right after
// it is paid for. That reuses everything the plan already does: the webhook
// gives Pro on checkout.session.completed, keeps it through
// customer.subscription.updated (a cancel toggle is not a plan change), and
// takes it away on customer.subscription.deleted when the month ends. So the
// webhook needed no change.
//
// Two things turn renewal off, so a pass never renews even if one is missed:
// the dashboard calls /api/stripe/pass-confirm when the buyer lands back, and
// the daily `end-pro-pass-renewals` job sweeps any pass still set to renew.
import type Stripe from 'stripe'

export const PRO_PASS = {
  price: 8,
  days: 30,
  // Stripe metadata that marks a subscription as a pass.
  metaKey: 'pass',
  metaValue: 'month',
} as const

export const PRO_PASS_CHECKOUT_TEXT =
  'One month of Pro for $8. This pass does not renew: Pro ends when the month is up, and you can buy another or subscribe any time.'

export function isPassSubscription(sub: Pick<Stripe.Subscription, 'metadata'> | null | undefined): boolean {
  return sub?.metadata?.[PRO_PASS.metaKey] === PRO_PASS.metaValue
}

/** Turn renewal off for a pass. Safe to call more than once. */
export async function endPassRenewal(stripe: { subscriptions: Pick<Stripe.SubscriptionsResource, 'update'> }, sub: Stripe.Subscription): Promise<'ended' | 'already' | 'not_pass'> {
  if (!isPassSubscription(sub)) return 'not_pass'
  if (sub.cancel_at_period_end || sub.status === 'canceled') return 'already'
  await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true })
  return 'ended'
}

/** Search query for passes still set to renew (the daily sweep). */
export const PASS_SEARCH_QUERY = `metadata['${PRO_PASS.metaKey}']:'${PRO_PASS.metaValue}' AND status:'active'`
