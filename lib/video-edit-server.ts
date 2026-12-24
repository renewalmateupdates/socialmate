import type { SupabaseClient } from '@supabase/supabase-js'
import { stripe } from '@/lib/stripe'
import { isInternalEmail } from '@/lib/internal-accounts'
import { PLAN_VIDEO_EDITS, resolveWorkspacePlan } from '@/lib/plan'
import {
  VIDEO_EDIT_EVENT, VIDEO_EDIT_PACK, VIDEO_EDIT_PACK_TYPE, VIDEO_EDIT_PLAN, VIDEO_EDIT_SUB_TYPE,
  editAllowance, planEditMonth, type EditAllowance, type EditSource,
} from '@/lib/video-edit'

/**
 * Who has AI edits: from their plan (lib/plan.ts), and from the add-on or a
 * top-up, asked of Stripe each time (lib/video-edit.ts says why). Stripe Search
 * can lag a new payment by up to a minute, so the screen says so after checkout.
 */
export type EditorStatus = EditAllowance & {
  /** Edits a month the person's own plan includes, and when they refill. */
  planEdits:   number
  planRefills: string
  subscribed:  boolean
  periodStart: string | null
  periodEnd:   string | null
  packsBought: number
}

/** Stripe Search values are quoted; a user id is a UUID, but never trust that. */
const q = (v: string) => v.replace(/['\\]/g, '')

async function activeSubscription(userId: string) {
  const found = await stripe.subscriptions.search({
    query: `status:'active' AND metadata['type']:'${VIDEO_EDIT_SUB_TYPE}' AND metadata['user_id']:'${q(userId)}'`,
    limit: 5,
  })
  const sub = found.data[0]
  if (!sub) return null
  const item = sub.items.data[0] as unknown as { current_period_start?: number; current_period_end?: number }
  const legacy = sub as unknown as { current_period_start?: number; current_period_end?: number }
  const start = item?.current_period_start ?? legacy.current_period_start
  const end   = item?.current_period_end ?? legacy.current_period_end
  return {
    id: sub.id,
    customer: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
    periodStart: start ? new Date(start * 1000) : new Date(Date.now() - 30 * 86400_000),
    periodEnd:   end ? new Date(end * 1000) : null,
  }
}

async function packsBought(userId: string): Promise<number> {
  let count = 0
  let page: string | undefined
  for (let i = 0; i < 5; i++) {
    const res = await stripe.paymentIntents.search({
      query: `status:'succeeded' AND metadata['type']:'${VIDEO_EDIT_PACK_TYPE}' AND metadata['user_id']:'${q(userId)}'`,
      limit: 100,
      ...(page && { page }),
    })
    count += res.data.filter(pi => !pi.amount_received || pi.amount_received > 0).length
    if (!res.has_more || !res.next_page) break
    page = res.next_page
  }
  return count
}

async function countEdits(db: SupabaseClient, userId: string, source: EditSource, since?: Date): Promise<number> {
  let query = db.from('usage_events')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('event_type', VIDEO_EDIT_EVENT)
    .eq('metadata->>source', source)
  if (since) query = query.gte('created_at', since.toISOString())
  const { count, error } = await query
  if (error) throw new Error(`Could not count your edits: ${error.message}`)
  return count ?? 0
}

/** The Stripe customer holding the add-on, for the billing portal. */
export async function editorCustomer(userId: string): Promise<string | null> {
  return (await activeSubscription(userId))?.customer ?? null
}

/** Where the creator stands. Throws when Stripe or the database can't be read. */
export async function editorStatus(db: SupabaseClient, userId: string, email?: string | null): Promise<EditorStatus> {
  const month = planEditMonth()
  // Our own accounts test it without paying ourselves (the same as HERMES).
  if (isInternalEmail(email)) {
    return { allowed: true, source: 'month', planLeft: 0, monthLeft: VIDEO_EDIT_PLAN.editsPerMonth, packLeft: 0, planEdits: 0, planRefills: month.end.toISOString(), subscribed: true, periodStart: null, periodEnd: null, packsBought: 0 }
  }
  const [plan, sub, packs] = await Promise.all([resolveWorkspacePlan(db, userId), activeSubscription(userId), packsBought(userId)])
  const planEdits = PLAN_VIDEO_EDITS[plan]
  const [planUsed, monthUsed, packUsed] = await Promise.all([
    planEdits ? countEdits(db, userId, 'plan', month.start) : Promise.resolve(0),
    sub ? countEdits(db, userId, 'month', sub.periodStart) : Promise.resolve(0),
    countEdits(db, userId, 'pack'),
  ])
  return {
    ...editAllowance({ planEdits, planUsed, subscribed: !!sub, monthUsed, packsBought: packs, packUsed }),
    planEdits,
    planRefills: month.end.toISOString(),
    subscribed:  !!sub,
    periodStart: sub ? sub.periodStart.toISOString() : null,
    periodEnd:   sub?.periodEnd ? sub.periodEnd.toISOString() : null,
    packsBought: packs,
  }
}

export interface EditSlot {
  source:  EditSource
  /** Gives the edit back, for an analysis that ended without a plan. */
  release: () => Promise<void>
}

/**
 * Takes one edit before Gemini is asked. The row is written first and then
 * checked to be inside the allowance, so two requests at once can't both take
 * the last edit. Unlike YouTube's limit this fails closed: it is paid for.
 */
export async function reserveVideoEdit(db: SupabaseClient, userId: string, email?: string | null): Promise<EditSlot> {
  const status = await editorStatus(db, userId, email)
  if (!status.allowed || !status.source) throw new EditLimitError(status)
  const source = status.source

  const { data: mine, error } = await db
    .from('usage_events')
    .insert({ user_id: userId, event_type: VIDEO_EDIT_EVENT, metadata: { source } })
    .select('id')
    .single()
  if (error || !mine) throw new Error(`Could not record the edit: ${error?.message ?? 'no row'}`)

  const release = async () => {
    const { error: deleteError } = await db.from('usage_events').delete().eq('id', mine.id)
    if (deleteError) console.warn('[video-edit] could not give the edit back:', deleteError.message)
  }

  if (isInternalEmail(email)) return { source, release }
  const limit = source === 'plan' ? status.planEdits : source === 'month' ? VIDEO_EDIT_PLAN.editsPerMonth : status.packsBought * VIDEO_EDIT_PACK.edits
  const since = source === 'plan' ? planEditMonth().start.toISOString() : source === 'month' ? status.periodStart : null
  let first = db.from('usage_events').select('id')
    .eq('user_id', userId).eq('event_type', VIDEO_EDIT_EVENT).eq('metadata->>source', source)
  if (since) first = first.gte('created_at', since)
  const { data: rows, error: readError } = await first
    .order('created_at', { ascending: true }).order('id', { ascending: true }).limit(Math.max(1, limit))
  if (readError || !rows) {
    await release()
    throw new Error(`Could not check your edits: ${readError?.message ?? 'no rows'}`)
  }
  if (!rows.some(r => r.id === mine.id)) {
    await release()
    throw new EditLimitError({ ...status, allowed: false, source: null })
  }
  return { source, release }
}

export class EditLimitError extends Error {
  constructor(public status: EditAllowance) {
    super('No AI edits left.')
  }
}
