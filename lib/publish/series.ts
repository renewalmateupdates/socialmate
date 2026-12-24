import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * The next turn of a repeating post (Dec 24, 2026).
 *
 * The scheduled job adds one after a turn goes out (lib/inngest.ts). A turn that
 * every platform refused, or that the backup had to send, left nothing behind it,
 * so the series ended without a word: a daily post meant to run for weeks stopped
 * on its first day. The publish route adds the next turn for those two.
 */

/** A series stops by itself once this many turns in a row went nowhere. */
export const STOP_AFTER = 3

/** What a post's metadata says about one turn's tries, which is no use to the next. */
const THIS_TURN_ONLY = ['publish_attempts', 'last_publish_error', 'original_scheduled_at']

export type NextTurn = 'scheduled' | 'stopped' | 'not_saved'

export type RepeatingPost = {
  id: string
  user_id: string
  workspace_id?: string | null
  content?: string | null
  platforms?: string[] | null
  destinations?: unknown
  media_urls?: string[] | null
  scheduled_at?: string | null
  metadata?: unknown
  is_recurring?: boolean | null
  recurrence_rule?: string | null
  recurrence_end_date?: string | null
  recurrence_parent_id?: string | null
}

export type SendEvent = (event: { name: string; data: Record<string, unknown> }) => Promise<unknown>

/** One step of a repeat rule, the same as the job's own (scripts/test-publish-outcome.mjs holds them together). */
export function nextOccurrence(from: Date, rule: string): Date {
  const next = new Date(from)
  if (rule === 'daily') next.setUTCDate(next.getUTCDate() + 1)
  else if (rule === 'biweekly') next.setUTCDate(next.getUTCDate() + 14)
  else if (rule === 'monthly') {
    const month = next.getUTCMonth() + 1
    next.setUTCMonth(month)
    // Jan 31 plus a month is Mar 3: back to the last day of the month meant.
    if (next.getUTCMonth() !== month % 12) next.setUTCDate(0)
  } else next.setUTCDate(next.getUTCDate() + 7)
  return next
}

/** When it goes out next, or null once the series is over. Never a time already gone: a late turn is not made up for. */
export function nextTurnAt(post: RepeatingPost, now = new Date()): Date | null {
  if (!post.is_recurring || !post.recurrence_rule || !post.scheduled_at) return null
  // A turn that was tried again later has had scheduled_at moved: step from the time it was meant for.
  const meant = (post.metadata as { original_scheduled_at?: string } | null)?.original_scheduled_at ?? post.scheduled_at
  let next = nextOccurrence(new Date(meant), post.recurrence_rule)
  while (next <= now) next = nextOccurrence(next, post.recurrence_rule)
  return post.recurrence_end_date && next > new Date(post.recurrence_end_date) ? null : next
}

/**
 * Schedules the turn after `post`, which has just been settled. Null when there is
 * none to schedule: it doesn't repeat, or the series has reached its end date.
 */
export async function scheduleNextTurn(db: SupabaseClient, post: RepeatingPost, send: SendEvent, now = new Date()): Promise<NextTurn | null> {
  const at = nextTurnAt(post, now)
  if (!at) return null

  const first = post.recurrence_parent_id ?? post.id
  const { data: turns, error: readError } = await db
    .from('posts')
    .select('id, status')
    .or(`id.eq.${first},recurrence_parent_id.eq.${first}`)
    .order('scheduled_at', { ascending: false })
    .limit(STOP_AFTER)
  if (readError) {
    // Without the list, adding one could post twice. The person is told instead.
    console.error(`[series] could not read the turns of ${first}:`, readError.message)
    return 'not_saved'
  }
  if (turns?.some(t => t.status === 'scheduled' && t.id !== post.id)) return 'scheduled'
  if (turns && turns.length >= STOP_AFTER && turns.every(t => t.status === 'failed')) return 'stopped'

  // The post's own choices go along, such as the account picked.
  const choices = Object.fromEntries(Object.entries(post.metadata ?? {}).filter(([key]) => !THIS_TURN_ONLY.includes(key)))
  const { data: made, error } = await db
    .from('posts')
    .insert({
      user_id:              post.user_id,
      workspace_id:         post.workspace_id ?? null,
      content:              post.content,
      platforms:            post.platforms,
      destinations:         post.destinations ?? {},
      media_urls:           post.media_urls ?? null,
      status:               'scheduled',
      scheduled_at:         at.toISOString(),
      is_recurring:         true,
      recurrence_rule:      post.recurrence_rule,
      recurrence_end_date:  post.recurrence_end_date ?? null,
      recurrence_parent_id: first,
      ...(Object.keys(choices).length > 0 && { metadata: choices }),
    })
    .select('id')
    .single()
  if (error || !made) {
    console.error(`[series] could not schedule the turn after ${post.id}:`, error?.message)
    return 'not_saved'
  }
  // Without this it waits for the backup, hours late.
  await send({ name: 'post/scheduled', data: { postId: made.id, scheduledAt: at.toISOString() } })
    .catch(err => console.error('[series] queueing the next turn failed:', err))
  return 'scheduled'
}

/** What to add under "it did not go out" about the turns still to come. */
export function nextTurnLines(next: NextTurn | null | undefined): string[] {
  if (next === 'scheduled') return ['This post repeats. The next one is in your Queue.']
  if (next === 'stopped') return [`This post repeats, and it has not gone out ${STOP_AFTER} times in a row, so SocialMate stopped it. Once this is fixed, schedule it again.`]
  if (next === 'not_saved') return ['This post repeats, but the next one could not be scheduled. Please schedule it again.']
  return []
}
