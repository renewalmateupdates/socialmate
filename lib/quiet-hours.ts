import type { SupabaseClient } from '@supabase/supabase-js'
import { inQuietHours } from './clock-window'

/** Do Not Disturb for this person right now (Settings, Scheduling). A failed read says no: send it rather than lose it. */
export async function isQuietFor(db: SupabaseClient, userId: string, now: Date): Promise<boolean> {
  const { data, error } = await db
    .from('user_settings')
    .select('dnd_enabled, dnd_start, dnd_end, timezone')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) console.warn('[push] quiet hours lookup failed:', error.message)
  return inQuietHours(now, data)
}
