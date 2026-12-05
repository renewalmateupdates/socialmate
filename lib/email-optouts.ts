import type { SupabaseClient } from '@supabase/supabase-js'
import { selectAll, oldestFirst } from '@/lib/admin-metrics'
import { UNSUBSCRIBED_EVENT } from '@/lib/email-events'

/**
 * Everyone who said no to our news and check-in emails: replied "unsubscribe"
 * to one of them, or turned the newsletter off (at signup, in setup, in
 * Settings, or with its link). Any one of those is a no for all of them.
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
