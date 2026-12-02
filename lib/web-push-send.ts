// Sending one web push to every device a person turned push on for.
// Nothing here is imported at run time (the one import is a type), so
// scripts/test-push.mjs runs this file on its own: the routes hand in the real
// database client and the real `web-push` sender.
//
// Until Dec 2, 2026 `/api/notifications/send` and `/test` read the person's
// subscription with `.maybeSingle()`. push_subscriptions holds one row per
// device (its unique key is the endpoint), so a person with push on in two
// browsers made that read fail with "multiple rows", and neither browser got
// anything. Nobody has ever received one (the table has never held a row), so
// nothing showed it.

import type { SupabaseClient } from '@supabase/supabase-js'

export type PushRow = { endpoint: string; p256dh: string; auth_key: string }
export type PushTarget = { endpoint: string; keys: { p256dh: string; auth: string } }
export type PushSender = (target: PushTarget, payload: string) => Promise<unknown>

export type PushResult = {
  /** devices whose push service accepted the message */
  sent: number
  /** devices that failed for a reason other than being gone */
  failed: number
  /** endpoints the push service says no longer exist (404 or 410): delete these rows */
  gone: string[]
  /** one short reason per failure: a status code or "error". Never an endpoint */
  reasons: string[]
}

/** Most devices read or kept per person. Subscribing is open to anyone signed in, so both have a limit. */
export const MAX_PUSH_DEVICES = 10

function statusOf(err: unknown): number | null {
  const code = (err as { statusCode?: unknown } | null)?.statusCode
  return typeof code === 'number' ? code : null
}

/**
 * Sends `payload` to every row at once. One device failing never stops the
 * others. A 404 or 410 means the browser dropped the subscription (the
 * web-push library's own rule), so that row is returned in `gone` to delete
 * instead of counting as a failure.
 */
export async function sendToDevices(rows: readonly PushRow[], payload: string, send: PushSender): Promise<PushResult> {
  const settled = await Promise.allSettled(
    rows.map(r => send({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth_key } }, payload)),
  )
  const result: PushResult = { sent: 0, failed: 0, gone: [], reasons: [] }
  settled.forEach((s, i) => {
    if (s.status === 'fulfilled') {
      result.sent += 1
      return
    }
    const code = statusOf(s.reason)
    if (code === 404 || code === 410) {
      result.gone.push(rows[i].endpoint)
    } else {
      result.failed += 1
      result.reasons.push(code === null ? 'error' : String(code))
    }
  })
  return result
}

export type Delivery =
  /** the person has no device with push on */
  | { kind: 'none' }
  /** the read of their devices failed */
  | { kind: 'read_failed' }
  | { kind: 'done'; result: PushResult; removed: number }

/**
 * Reads the person's devices, sends to all of them, and deletes the ones the
 * push service says are gone. Every database error is logged; none is thrown
 * away. Logs carry status codes and counts, never an endpoint (an endpoint is
 * the address anyone could push to).
 */
export async function deliverPush(db: SupabaseClient, send: PushSender, userId: string, payload: string): Promise<Delivery> {
  const { data, error } = await db
    .from('push_subscriptions')
    .select('endpoint, p256dh, auth_key')
    .eq('user_id', userId)
    .limit(MAX_PUSH_DEVICES)
  if (error) {
    console.error('[push] could not read the devices:', error.message)
    return { kind: 'read_failed' }
  }
  const rows = (data ?? []) as PushRow[]
  if (rows.length === 0) return { kind: 'none' }

  const result = await sendToDevices(rows, payload, send)
  let removed = 0
  if (result.gone.length > 0) {
    const { error: deleteError } = await db
      .from('push_subscriptions')
      .delete()
      .eq('user_id', userId)
      .in('endpoint', result.gone)
    if (deleteError) console.warn('[push] could not remove expired devices:', deleteError.message)
    else removed = result.gone.length
  }
  if (result.failed > 0) {
    console.warn(`[push] ${result.failed} of ${rows.length} devices refused the message (${result.reasons.join(', ')})`)
  }
  return { kind: 'done', result, removed }
}

/** The HTTP status and JSON body a route answers with for a delivery. */
export function deliveryAnswer(d: Delivery): { status: number; body: Record<string, unknown> } {
  if (d.kind === 'none') return { status: 200, body: { ok: false, reason: 'No subscription found' } }
  if (d.kind === 'read_failed') return { status: 500, body: { error: 'Failed to fetch subscription' } }
  const counts = { sent: d.result.sent, failed: d.result.failed, removed: d.removed }
  if (d.result.sent > 0) return { status: 200, body: { ok: true, ...counts } }
  // Nothing was accepted. Only expired devices: say so. Anything else: the push service refused.
  if (d.result.failed === 0) return { status: 200, body: { ok: false, reason: 'Subscription expired', ...counts } }
  return { status: 500, body: { ok: false, error: 'Failed to send push notification', ...counts } }
}
