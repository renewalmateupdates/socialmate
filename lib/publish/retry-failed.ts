import type { SupabaseClient } from '@supabase/supabase-js'
import { countPublished } from '@/lib/post-activation'
import { publishToAll, type PublishResult } from '@/lib/publish'
import { outcomeOf } from '@/lib/publish/outcome'
import { postMediaUrls, publishOptionsFor } from '@/lib/publish/post-inputs'
import { sentIdSaver } from '@/lib/publish/sent-ids'
import { accountScopeFor } from '@/lib/team-workspaces'

/**
 * Sends a post again to the platforms it has no post id for, and records the
 * outcome. Used by the Retry button (/api/posts/[id]/retry), the admin rescue
 * and, since Dec 15, 2026, by the automatic retry of a partial post whose
 * failures were all "try again shortly" ones, such as Instagram still
 * processing a video (retryPartialPost in lib/inngest.ts).
 *
 * Only platforms without an id are sent, so nothing that already went out is
 * sent twice. One retry runs at a time: it takes the post the way the scheduled
 * publish does, so a second press, or a press while the automatic retry is
 * running, finds it busy instead of sending it again.
 */
export type RetryOutcome =
  | { ok: false; reason: 'not_found' | 'nothing_to_retry' | 'busy' | 'read_failed' | 'write_failed'; message?: string }
  | { ok: true; status: 'published' | 'partial' | 'failed'; results: PublishResult[]; allRetryable: boolean; /** On every platform, from this time and before. */ ids: Record<string, string> }

/** A retry that never finished lets go of the post after this long. */
const CLAIM_STALE_MS = 3 * 60_000
const CAN_RETRY = ['partial', 'failed']

export async function retryFailedPlatforms(db: SupabaseClient, postId: string, actingUserId?: string): Promise<RetryOutcome> {
  const stale = new Date(Date.now() - CLAIM_STALE_MS).toISOString()
  const { data: claimed, error } = await db
    .from('posts')
    .update({ publish_claimed_at: new Date().toISOString() })
    .eq('id', postId)
    .in('status', CAN_RETRY)
    .or(`publish_claimed_at.is.null,publish_claimed_at.lt.${stale}`)
    .select('id, user_id, platforms, platform_post_ids, platform_errors, content, scheduled_at, destinations, workspace_id, media_urls, metadata, recurrence_parent_id, status, published_at')
  if (error) return { ok: false, reason: 'read_failed', message: error.message }
  const post = claimed?.[0]
  if (!post) {
    const { data: there, error: lookError } = await db.from('posts').select('status').eq('id', postId).maybeSingle()
    if (lookError) return { ok: false, reason: 'read_failed', message: lookError.message }
    return { ok: false, reason: !there ? 'not_found' : CAN_RETRY.includes(there.status) ? 'busy' : 'nothing_to_retry' }
  }

  const all: string[] = post.platforms ?? []
  const existing: Record<string, string> = post.platform_post_ids ?? {}
  const failed = all.filter((p: string) => !existing[p])

  // None left when a platform confirmed late, after its time was up: the post is
  // out everywhere and only its status is behind.
  let results: PublishResult[] = []
  const sentIds = sentIdSaver(db, postId, existing)
  if (failed.length > 0) {
    const { ownerId, accountWorkspaceId } = await accountScopeFor(db, post.workspace_id, actingUserId ?? post.user_id)
    results = await publishToAll(
      ownerId, failed, post.content, post.destinations ?? {}, accountWorkspaceId, {}, postMediaUrls(post.media_urls),
      { ...await publishOptionsFor(db, post, { ownerId, accountWorkspaceId }), onSent: sentIds.save },
    )
  }

  const now = outcomeOf(results)
  const ids = sentIds.all()
  const status = all.length > 0 && all.every(p => !!ids[p]) ? 'published' : all.some(p => !!ids[p]) ? 'partial' : 'failed'
  const { error: writeErr } = await db.from('posts').update({
    platform_post_ids:  ids,
    platform_errors:    Object.keys(now.errors).length > 0 ? now.errors : null,
    status,
    publish_claimed_at: null,
    ...(status !== 'failed' && { published_at: post.published_at ?? new Date().toISOString() }),
  }).eq('id', postId)
  if (writeErr) return { ok: false, reason: 'write_failed', message: writeErr.message }

  // Its first time out: it counts now, as any published post does.
  if (post.status === 'failed' && status !== 'failed') await countPublished(db, post, { status, ids }, 'retry')

  const stillFailed = results.filter(r => !r.success)
  return { ok: true, status, results, allRetryable: stillFailed.length > 0 && stillFailed.every(r => r.retryable), ids }
}
