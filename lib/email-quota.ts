import type { SupabaseClient } from '@supabase/supabase-js'
import { adminAccountId } from '@/lib/admin-account'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/**
 * How many emails are left (Dec 25, 2026).
 *
 * Resend's free plan allows 100 emails a UTC day and 3,000 a month, all kinds together:
 * a sign-up confirmation, a password reset, "your post is live", and any email that comes
 * in. Past either it refuses every one of them. Its answer to a send says how many are
 * used, so each send leaves that count in usage_events, and the least important email
 * stops first. https://resend.com/docs/knowledge-base/account-quotas-and-limits
 */
export const EMAILS_PER_DAY = 100
export const EMAILS_PER_MONTH = 3_000
export const EMAIL_QUOTA_EVENT = 'email_quota'

/** Past this many in a day, "your post is live" is told in the app only. The rest are for sign-ups, resets and failures. */
export const NOTICES_STOP_AT = 80

/** The counts in Resend's answer. A paid plan sends none. */
export function quotaIn(answer: unknown): { day: number | null; month: number | null } | null {
  const headers = (answer as { headers?: unknown } | null | undefined)?.headers
  const read = (name: string) => {
    const value = headers instanceof Headers ? headers.get(name) : (headers as Record<string, unknown> | null | undefined)?.[name]
    return value != null && /^\d+$/.test(String(value)) ? Number(value) : null
  }
  const day = read('x-resend-daily-quota'), month = read('x-resend-monthly-quota')
  return day === null && month === null ? null : { day, month }
}

/** Keeps the counts from one send. Nobody waits for it, and a lost one is made up by the next. */
export function noteEmailQuota(answer: unknown): void {
  const used = quotaIn(answer)
  if (!used) return
  void (async () => {
    const db = getSupabaseAdmin()
    const { error } = await db.from('usage_events').insert({ user_id: await adminAccountId(db), event_type: EMAIL_QUOTA_EVENT, metadata: used })
    if (error) throw new Error(error.message)
  })().catch(err => console.warn('[mail] email count not recorded:', err instanceof Error ? err.message : err))
}

/**
 * What Resend last said, or null when it never has: used since midnight UTC, used this
 * month, and `peak`, the most either day reached in the last 24 hours. A daily check that
 * read only today's count would never see an evening that ran out. Throws when it can't be read.
 */
export async function emailsUsed(db: SupabaseClient, now: Date = new Date()): Promise<{ day: number; month: number; peak: number } | null> {
  // No more than 100 go out in a day, so 200 rows reach back past yesterday.
  const { data, error } = await db.from('usage_events').select('metadata, created_at')
    .eq('user_id', await adminAccountId(db)).eq('event_type', EMAIL_QUOTA_EVENT)
    .order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error(`email count: ${error.message}`)
  const rows = (data ?? []) as { metadata: { day: number | null; month: number | null }; created_at: string }[]
  if (rows.length === 0) return null
  const at = new Date(rows[0].created_at).toISOString(), today = now.toISOString()
  const recent = rows.filter(r => now.getTime() - Date.parse(r.created_at) < 86_400_000)
  return {
    day: at.slice(0, 10) === today.slice(0, 10) ? rows[0].metadata.day ?? 0 : 0,
    month: at.slice(0, 7) === today.slice(0, 7) ? rows[0].metadata.month ?? 0 : 0,
    peak: Math.max(0, ...recent.map(r => r.metadata.day ?? 0)),
  }
}

/** Whether "your post is live" may still be emailed today. A count that can't be read holds nothing back. */
export async function roomForNotices(db: SupabaseClient): Promise<boolean> {
  try {
    const used = await emailsUsed(db)
    return !used || used.day < NOTICES_STOP_AT
  } catch (err) {
    console.warn('[mail] could not read how many emails are left:', err instanceof Error ? err.message : err)
    return true
  }
}
