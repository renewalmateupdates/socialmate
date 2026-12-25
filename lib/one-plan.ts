import type Stripe from 'stripe'
import { SUPPORT_EMAIL } from '@/lib/contact'
import { isPassSubscription } from '@/lib/pro-pass'
import { STRIPE_ADDON_PRICE_IDS as ADDON, STRIPE_PLAN_PRICE_IDS as PLAN } from '@/lib/site-facts'

/**
 * One person, one plan. Every purchase used to make a new Stripe customer and a new subscription,
 * and the billing page opens only the newest, so someone who pressed Upgrade twice, or went from
 * Pro to Agency, paid for both every month (found Dec 25, 2026). /api/stripe/checkout asks here
 * before it sells. HERMES is one of a kind too, and so is SOMA in each workspace.
 */
type Sold = { kind: 'plan' | 'hermes' | 'soma'; name: string; every: 'month' | 'year' }

const SOLD: Record<string, Sold> = {
  [PLAN.proMonthly]: { kind: 'plan', name: 'Pro', every: 'month' },
  [PLAN.proAnnual]: { kind: 'plan', name: 'Pro', every: 'year' },
  [PLAN.agencyMonthly]: { kind: 'plan', name: 'Agency', every: 'month' },
  [PLAN.agencyAnnual]: { kind: 'plan', name: 'Agency', every: 'year' },
  // Off sale since Aug 12, 2026, and still billed for whoever has one.
  price_1T9S2v7OMwDowUuULHznqUD5: { kind: 'plan', name: 'Pro', every: 'month' },
  price_1TFMHx7OMwDowUuUl9PqWxMs: { kind: 'plan', name: 'Pro', every: 'year' },
  price_1TFMHp7OMwDowUuUgeLAeJNY: { kind: 'plan', name: 'Agency', every: 'month' },
  price_1TFMI07OMwDowUuUoHfKJEpo: { kind: 'plan', name: 'Agency', every: 'year' },
  [ADDON.hermesStarter]: { kind: 'hermes', name: 'HERMES Starter', every: 'month' },
  [ADDON.hermesPro]: { kind: 'hermes', name: 'HERMES Pro', every: 'month' },
  [ADDON.somaAutopilot]: { kind: 'soma', name: 'SOMA Autopilot', every: 'month' },
  [ADDON.somaFullSend]: { kind: 'soma', name: 'SOMA Full Send', every: 'month' },
}
export const soldAs = (price: string | null | undefined): Sold | null => (price ? SOLD[price] : null) ?? null

type Pay = Pick<Stripe, 'customers' | 'subscriptions' | 'checkout' | 'billingPortal'>
type Sub = Stripe.Subscription
/** Who is asking, and the ids our own tables hold for them. */
export type Buyer = { userId: string; email: string | null | undefined; customerId?: string | null; subscriptionId?: string | null; workspaceId?: string | null }

/** Still being billed for, or about to be. */
const LIVE = ['active', 'trialing', 'past_due', 'unpaid']
const itemOf = (sub: Sub, kind: Sold['kind']) => sub.items.data.find(i => soldAs(i.price.id)?.kind === kind)
const idOf = (x: string | { id: string } | null) => (typeof x === 'string' ? x : x?.id ?? null)
const sameWorkspace = (a?: string | null, b?: string | null) => !a || !b || a === b

/**
 * The live subscription that a new one at `price` would double, and the customer record to sell to,
 * so the billing page shows everything a person pays for. Looks past our own tables: they hold one
 * subscription, and the double was on a customer they had forgotten.
 */
export async function whatTheyHave(stripe: Pay, buyer: Buyer, price: string): Promise<{ held: Sub | null; customer: string | null }> {
  const kind = soldAs(price)?.kind
  const [known, records] = await Promise.all([
    buyer.subscriptionId
      ? stripe.subscriptions.retrieve(buyer.subscriptionId).catch(err => { if (err?.code === 'resource_missing') return null; throw err })
      : null,
    buyer.email ? stripe.customers.list({ email: buyer.email, limit: 100, expand: ['data.subscriptions'] }) : null,
  ])
  const customers = records?.data ?? []
  const live = [known, ...customers.flatMap(c => c.subscriptions?.data ?? [])].filter((s): s is Sub => Boolean(s && LIVE.includes(s.status)))
  const same = live.filter(s => kind && itemOf(s, kind) && (kind !== 'soma' || sameWorkspace(s.metadata?.workspace_id, buyer.workspaceId)))
  // RenewalMate bills through this Stripe account too: never sell on one of its customers.
  const ours = customers.find(c => c.id === buyer.customerId) ?? customers.find(c => c.subscriptions?.data.some(s => s.items.data.some(i => soldAs(i.price.id))))
  return { held: same.find(s => !isPassSubscription(s)) ?? same[0] ?? null, customer: ours?.id ?? null }
}

/** Closes the payment pages this person still has open for the same thing, or paying on an older one makes a second subscription. */
export async function closeOpenCheckouts(stripe: Pay, buyer: Buyer, price: string): Promise<void> {
  const kind = soldAs(price)?.kind
  if (!kind || !buyer.email) return
  const open = await stripe.checkout.sessions.list({ customer_details: { email: buyer.email }, status: 'open', limit: 100, expand: ['data.line_items'] })
  await Promise.all(open.data
    .filter(s => s.metadata?.user_id === buyer.userId
      && s.line_items?.data.some(i => soldAs(i.price?.id)?.kind === kind)
      && (kind !== 'soma' || sameWorkspace(s.metadata?.workspace_id, buyer.workspaceId)))
    .map(async s => {
      try {
        await stripe.checkout.sessions.expire(s.id)
      } catch (err) {
        // Paid or run out a moment ago is fine: whatever it bought is looked up next.
        if ((await stripe.checkout.sessions.retrieve(s.id)).status === 'open') throw err
      }
    }))
}

/** What to say to someone who already has one, and where to send them. */
export function whyNot(held: Sub, price: string): { error: string; billing: boolean; ask?: string } {
  const wants = soldAs(price)!, item = itemOf(held, wants.kind)!, has = soldAs(item.price.id)!
  if (held.status === 'past_due' || held.status === 'unpaid') {
    return { error: `You already have ${has.name}, but its last payment didn't go through. Update your card in billing and it carries on.`, billing: true }
  }
  if (has.name === wants.name && has.every === wants.every) {
    const end = item.current_period_end ?? (held as unknown as { current_period_end?: number }).current_period_end
    return held.cancel_at_period_end && end
      ? { error: `You have ${has.name} until ${new Date(end * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}. To keep it after that, turn renewal back on in billing.`, billing: true }
      : { error: `You already have ${has.name}. Nothing was charged.`, billing: true }
  }
  const change = has.name === wants.name ? `pay for it by the ${wants.every}` : `move to ${wants.name}`
  return { error: `You already pay for ${has.name}. To ${change} without paying twice, email ${SUPPORT_EMAIL} and we'll switch it for you.`, billing: false, ask: `Please switch me from ${has.name} to ${wants.name}, paid by the ${wants.every}` }
}

/**
 * Stripe's own page for changing a plan: it shows what is due today, with what they already paid
 * taken off. Null while "Customers can switch plans" is off in Stripe's billing page settings, or
 * doesn't list this price; `whyNot` has the words for that.
 */
export async function switchPage(stripe: Pay, held: Sub, price: string, back: string, promo?: string | null): Promise<string | null> {
  const wants = soldAs(price)!, item = itemOf(held, wants.kind)!, has = soldAs(item.price.id)!
  if (!['active', 'trialing'].includes(held.status) || (has.name === wants.name && has.every === wants.every)) return null
  try {
    const page = await stripe.billingPortal.sessions.create({
      customer: idOf(held.customer)!,
      return_url: back,
      flow_data: {
        type: 'subscription_update_confirm',
        subscription_update_confirm: {
          subscription: held.id,
          items: [{ id: item.id, price, quantity: 1 }],
          ...(promo ? { discounts: [{ promotion_code: promo }] } : {}),
        },
        after_completion: { type: 'redirect', redirect: { return_url: back } },
      },
    })
    return page.url
  } catch (err) {
    console.warn('[one-plan] Stripe would not open the switch page:', err instanceof Error ? err.message : err)
    return null
  }
}

/** Everyone paying for two of the same thing, as lists of subscription ids. Read each morning by /api/cron/job-watch. */
export async function payingTwice(stripe: Pay): Promise<string[][]> {
  const groups = new Map<string, string[]>()
  for (let after: string | undefined, page = 0; page < 50; page++) {
    const found = await stripe.subscriptions.list({ limit: 100, expand: ['data.customer'], ...(after ? { starting_after: after } : {}) })
    for (const sub of found.data) {
      if (!LIVE.includes(sub.status) || sub.cancel_at_period_end) continue
      const kind = sub.items.data.map(i => soldAs(i.price.id)?.kind).find(Boolean)
      const customer = sub.customer as Stripe.Customer
      const who = customer?.email?.toLowerCase() || sub.metadata?.user_id
      if (!kind || !who) continue
      const key = [who, kind, kind === 'soma' ? sub.metadata?.workspace_id ?? '' : ''].join(' ')
      groups.set(key, [...(groups.get(key) ?? []), sub.id])
    }
    after = found.data.at(-1)?.id
    if (!found.has_more || !after) break
  }
  return Array.from(groups.values()).filter(ids => ids.length > 1)
}

/** Ids only: a customer's address does not need to sit in an email. */
export function payingTwiceEmail(people: string[][]): { subject: string; html: string } {
  const who = people.length === 1 ? 'One person is' : `${people.length} people are`
  const link = (id: string) => `<a href="https://dashboard.stripe.com/subscriptions/${id}">${id}</a>`
  return {
    subject: `${who} paying for two plans`,
    html: `<p>${who} being billed for more than one of the same thing. Open both in Stripe, cancel the one SocialMate doesn't use, and refund it.</p><ul>${people.map(ids => `<li>${ids.map(link).join(' and ')}</li>`).join('')}</ul>`,
  }
}
