import type Stripe from 'stripe'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adminAccountId } from '@/lib/admin-account'

/**
 * What we pay for every month or year, and a word before one of them changes (Dec 25, 2026).
 *
 * The list is private and this repository is public, so it lives in the database: the newest
 * `paid_costs` row of usage_events holds all of it, and a change is a new row
 * (scripts/paid-costs.mjs). The Costs page shows it.
 */
export type PaidCost = {
  name: string
  dollars: number
  every: 'month' | 'year'
  /** The next day it is charged, as 2027-01-19. */
  next: string
  /** What it costs from that day on, when that is another number. */
  then?: number
  /** What to know or do before that day. */
  note?: string
}

export const PAID_COSTS_EVENT = 'paid_costs'
export const PAID_COST_TOLD_EVENT = 'paid_cost_told'
/** How long before a charge the email goes out. */
export const TELL_DAYS = 7
const DAY_MS = 86_400_000

const isDay = (day: unknown): day is string => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) && new Date(`${day}T00:00:00Z`).toISOString().startsWith(day)

/** What is wrong with a list, or null. */
export function wrongWith(costs: unknown): string | null {
  if (!Array.isArray(costs)) return 'it is not a list'
  for (const c of costs as Partial<PaidCost>[]) {
    const name = typeof c?.name === 'string' && c.name.trim() ? c.name : null
    if (!name) return 'one has no name'
    for (const n of [c.dollars, c.then ?? 0]) if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return `${name} has no price`
    if (c.every !== 'month' && c.every !== 'year') return `${name} is paid neither by the month nor by the year`
    if (!isDay(c.next)) return `${name} has no day it is charged next`
  }
  return null
}

/** The same cost, with its next day in the future: a day that passed was charged, and a new price has begun. */
export function upToDate(cost: PaidCost, now: Date): PaidCost {
  const today = now.toISOString().slice(0, 10), [year, month, day] = cost.next.split('-').map(Number)
  let next = cost.next
  for (let i = 1; next < today; i++) {
    const months = month - 1 + i * (cost.every === 'year' ? 12 : 1)
    const last = new Date(Date.UTC(year, months + 1, 0)).getUTCDate() // the 31st is charged on the 30th, and is the 31st again after
    next = new Date(Date.UTC(year, months, Math.min(day, last))).toISOString().slice(0, 10)
  }
  if (next === cost.next) return cost
  const { then, ...rest } = cost
  return { ...rest, dollars: then ?? cost.dollars, next }
}

export const monthly = (costs: PaidCost[]) => costs.reduce((sum, c) => sum + (c.every === 'year' ? c.dollars / 12 : c.dollars), 0)

/** The ones to say something about: charged within the week, and yearly, about to change, or with a note. The rest is no news. */
export const dueSoon = (costs: PaidCost[], now: Date) => costs.filter(c =>
  (c.every === 'year' || c.note || (c.then ?? c.dollars) !== c.dollars) && Date.parse(`${c.next}T00:00:00Z`) - now.getTime() <= TELL_DAYS * DAY_MS)

/** The list as it stands today, soonest first. null when nobody has written one. */
export async function readPaidCosts(db: SupabaseClient, now: Date = new Date()): Promise<PaidCost[] | null> {
  const { data, error } = await db.from('usage_events').select('metadata').eq('event_type', PAID_COSTS_EVENT).order('created_at', { ascending: false }).limit(1)
  if (error) throw new Error(`paid costs not read: ${error.message}`)
  const costs = (data?.[0]?.metadata as { costs?: PaidCost[] } | undefined)?.costs
  return costs ? costs.map(c => upToDate(c, now)).sort((a, b) => a.next.localeCompare(b.next)) : null
}

const money = (n: number) => `$${n.toFixed(2)}`
const escaped = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const longDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' })
/** "$39.00 a month from January 19, 2027 (now $1.00)" */
export const priceOf = (c: PaidCost) => ((c.then ?? c.dollars) === c.dollars
  ? `${money(c.dollars)} a ${c.every}, next on ${longDay(c.next)}`
  : `${money(c.then!)} a ${c.every} from ${longDay(c.next)} (now ${money(c.dollars)})`)

/** The daily check: the email to send, if any, and what to remember once it is sent. Each charge is told once. */
export async function checkPaidCosts(db: SupabaseClient, appUrl: string, now: Date = new Date()) {
  const soon = dueSoon((await readPaidCosts(db, now)) ?? [], now)
  if (soon.length === 0) return { mail: null, due: [], remember: async () => {} }
  const { data, error } = await db.from('usage_events').select('metadata').eq('event_type', PAID_COST_TOLD_EVENT)
    .gte('created_at', new Date(now.getTime() - 2 * TELL_DAYS * DAY_MS).toISOString()).limit(1000)
  if (error) throw new Error(`earlier warnings not read: ${error.message}`)
  const told = new Set((data ?? []).map(r => `${r.metadata?.name} ${r.metadata?.next}`)), fresh = soon.filter(c => !told.has(`${c.name} ${c.next}`))
  return {
    mail: fresh.length === 0 ? null : {
      subject: `${fresh[0].name}: ${money(fresh[0].then ?? fresh[0].dollars)} on ${longDay(fresh[0].next)}${fresh.length > 1 ? `, and ${fresh.length - 1} more` : ''}`,
      html: `<p>Coming up within a week:</p><ul>${fresh.map(c => `<li style="margin-bottom:12px"><strong>${escaped(c.name)}</strong>: ${priceOf(c)}${c.note ? `<br>${escaped(c.note)}` : ''}</li>`).join('')}</ul><p>The whole list is on <a href="${appUrl}/admin/costs">the Costs page</a>.</p>`,
    },
    due: fresh.map(c => `${c.name} ${c.next}`),
    remember: async () => {
      const owner = await adminAccountId(db)
      const { error } = await db.from('usage_events').insert(fresh.map(({ name, next }) => ({ user_id: owner, event_type: PAID_COST_TOLD_EVENT, metadata: { name, next } })))
      if (error) throw new Error(`warnings not remembered: ${error.message}`)
    },
  }
}

/** What Stripe took in this month and kept of it, in dollars. */
export async function stripeFees(stripe: Stripe, now: Date = new Date()): Promise<{ taken: number; fees: number }> {
  const since = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) / 1000), sum = { taken: 0, fees: 0 }
  for await (const t of stripe.balanceTransactions.list({ created: { gte: since }, limit: 100 })) {
    if (t.currency !== 'usd') continue
    sum.fees += t.fee / 100
    if (t.type === 'charge' || t.type === 'payment') sum.taken += t.amount / 100
  }
  return sum
}
