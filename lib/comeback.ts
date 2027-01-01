import type { SupabaseClient } from '@supabase/supabase-js'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

/**
 * Who the "it's been a week" emails may go to (Jan 2, 2027).
 *
 * They went by last_sign_in_at, which does not move when someone comes back on a
 * saved session. About 8 of the 78 people a month who reached day 7 had been back in
 * between, two of them to publish, and were told they had left.
 *
 * So the day still comes from the last sign-in, which keeps each email to one day,
 * and anyone with activity after that sign-in's first day is left out. Counting the
 * days from the last activity instead would mail someone who posts every Sunday
 * every single week.
 */
export const COMEBACK_DAYS = [7, 14, 30]
const DAY = 86_400_000

/** Our own notes about a person (an email sent, an unsubscribe) are not activity. */
const ACTIVITY = 'event_type.like.funnel_%,event_type.in.(mcp_call,live_clip)'

export const daysSince = (at: string, now: number) => Math.round((now - Date.parse(at)) / DAY)

/** Nothing later than a day after they signed in. That first day is the visit itself. */
export const stayedAway = (signedIn: string, activity: string[]) =>
  activity.every(at => Date.parse(at) <= Date.parse(signedIn) + DAY)

/** Leaves out everyone who has been back. Throws on a failed read, so nobody is mailed on a guess. */
export async function onlyStillAway<T extends { id: string; signedIn: string }>(db: SupabaseClient, people: T[]): Promise<T[]> {
  if (!people.length) return []
  const since = people.map(p => p.signedIn).sort()[0]
  const seen = new Map<string, string[]>()
  for (let i = 0; i < people.length; i += 100) {
    const ids = people.slice(i, i + 100).map(p => p.id)
    const rows = await selectAll<{ user_id: string; created_at: string }>('activity since the last sign-in', () =>
      oldestFirst(db.from('usage_events').select('id, user_id, created_at').in('user_id', ids).gte('created_at', since).or(ACTIVITY)))
    for (const r of rows) seen.set(r.user_id, [...(seen.get(r.user_id) ?? []), r.created_at])
  }
  return people.filter(p => stayedAway(p.signedIn, seen.get(p.id) ?? []))
}
