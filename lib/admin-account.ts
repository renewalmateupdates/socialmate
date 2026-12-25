import type { SupabaseClient } from '@supabase/supabase-js'
import { SUPPORT_EMAIL } from '@/lib/contact'

let id: string | null = null

/**
 * The admin account's id. usage_events needs an owner, so rows about our own
 * work (a job's heartbeat, the newsletter's AI call) belong to this account,
 * which every count of customers leaves out.
 */
export async function adminAccountId(db: SupabaseClient): Promise<string> {
  if (id) return id
  const { data, error } = await db.from('profiles').select('id').eq('email', SUPPORT_EMAIL).limit(1)
  if (error || !data?.length) throw new Error(`admin account lookup failed: ${error?.message ?? 'no such profile'}`)
  id = data[0].id as string
  return id
}
