import type { SupabaseClient } from '@supabase/supabase-js'
import { platformDisplayName } from '@/lib/connected-platforms'
import { sentPlatformIds } from './repair-sent'
import { notConfirmed } from './retry'

/** A run that never let go of its post has died: none takes this long. */
const CLAIM_STALE_MS = 3 * 60_000

/**
 * Takes a post so that only one caller sends it: a conditional update, so of two
 * at the same moment one gets the row and the other gets nothing.
 *
 * `cutOff` says the run that had it before never let go. It died, perhaps with
 * the post on its way, so ask `mayBeOut` before sending anything.
 */
export async function claimPost(db: SupabaseClient, postId: string, statuses: string[]) {
  const take = (held: boolean) => {
    const query = db.from('posts').update({ publish_claimed_at: new Date().toISOString() }).eq('id', postId).in('status', statuses)
    return (held
      ? query.lt('publish_claimed_at', new Date(Date.now() - CLAIM_STALE_MS).toISOString())
      : query.is('publish_claimed_at', null)).select('*')
  }
  const free = await take(false)
  if (free.error || free.data?.length) return { post: free.data?.[0] ?? null, error: free.error, cutOff: false }
  const left = await take(true)
  return { post: left.data?.[0] ?? null, error: left.error, cutOff: true }
}

/** The platforms a run that died had started sending to: they may have the post. See `starting` in sent-ids.ts. */
export function mayBeOut(post: { platforms: string[] | null; platform_post_ids: unknown; platform_errors: unknown }): string[] {
  const ids = sentPlatformIds(post) ?? {}
  const errors = (post.platform_errors ?? {}) as Record<string, unknown>
  return (post.platforms ?? []).filter(p => !ids[p] && errors[p] === notConfirmed(platformDisplayName(p)))
}
