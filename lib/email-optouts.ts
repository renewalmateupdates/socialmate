import type { SupabaseClient } from '@supabase/supabase-js'
import { listAllAuthUsers, selectAll, oldestFirst } from '@/lib/admin-metrics'
import { UNSUBSCRIBED_EVENT } from '@/lib/email-events'
import { irisAudience } from '@/lib/iris-dispatch'

/**
 * Everyone who said no to our email: replied "unsubscribe" to one of them, or
 * turned the newsletter off (at signup, in setup, in Settings, or with its
 * link). Any one of those is a no for every email that isn't about something
 * the person did: news, check-ins, digests, the sign-up tips and one-off
 * notes (Joshua, Nov 18, 2026: don't send it to anyone who doesn't want it).
 * Pages past PostgREST's 1,000 rows and throws on a failed read, so a bad read
 * stops the send instead of mailing people who said no.
 */
export async function emailOptOutIds(db: SupabaseClient): Promise<Set<string>> {
  const [newsletterOff, replied] = await Promise.all([
    selectAll<{ user_id: string }>('newsletter opt-outs', () =>
      db.from('user_settings').select('user_id').eq('iris_opt_in', false).order('user_id', { ascending: true })),
    selectAll<{ user_id: string }>('unsubscribe replies', () =>
      oldestFirst(db.from('usage_events').select('id, user_id, created_at').eq('event_type', UNSUBSCRIBED_EVENT))),
  ])
  const ids = new Set<string>()
  for (const r of newsletterOff) ids.add(r.user_id)
  for (const r of replied) ids.add(r.user_id)
  return ids
}

/** The same question about one person. Throws on a failed read. */
export async function hasOptedOut(db: SupabaseClient, userId: string): Promise<boolean> {
  const [settings, replied] = await Promise.all([
    db.from('user_settings').select('iris_opt_in').eq('user_id', userId).maybeSingle(),
    db.from('usage_events').select('id').eq('event_type', UNSUBSCRIBED_EVENT).eq('user_id', userId).limit(1),
  ])
  if (settings.error) throw new Error(`newsletter choice: ${settings.error.message}`)
  if (replied.error) throw new Error(`unsubscribe replies: ${replied.error.message}`)
  return settings.data?.iris_opt_in === false || (replied.data?.length ?? 0) > 0
}

/**
 * The account a sign-up tip is going to, or null when it should not go: the
 * account is gone, or its owner said no. Throws on a failed read, so the step
 * retries instead of guessing.
 */
export async function dripRecipient(db: SupabaseClient, email: string): Promise<string | null> {
  const users = await listAllAuthUsers(db)
  const user = users.find(u => u.email?.toLowerCase() === email.toLowerCase())
  if (!user || await hasOptedOut(db, user.id)) return null
  return user.id
}

/** Who the weekly newsletter goes to: the cron, the admin send and its count. */
export async function irisRecipients(db: SupabaseClient): Promise<string[]> {
  // Opted in BY DEFAULT: include true AND null. .eq('iris_opt_in', true)
  // silently dropped legacy rows whose flag was never set.
  const [list, optOut, users] = await Promise.all([
    selectAll<{ user_id: string }>('newsletter list', () =>
      db.from('user_settings').select('user_id').or('iris_opt_in.eq.true,iris_opt_in.is.null').order('user_id', { ascending: true })),
    emailOptOutIds(db),
    listAllAuthUsers(db),
  ])
  return irisAudience(users, list.map(r => r.user_id), optOut)
}
