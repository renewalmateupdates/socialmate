import type { SupabaseClient } from '@supabase/supabase-js'
import { publishToAll, type PublishResult } from '@/lib/publish'
import { postMediaUrls, publishOptionsFor } from '@/lib/publish/post-inputs'
import { accountScopeFor } from '@/lib/team-workspaces'

/**
 * Sends a post again to the platforms it has no post id for, and records the
 * outcome. Used by the Retry button (/api/posts/[id]/retry) and, since Dec 15,
 * 2026, by the automatic retry of a partial post whose failures were all
 * "try again shortly" ones, such as Instagram still processing a video
 * (retryPartialPost in lib/inngest.ts).
 *
 * Only platforms without an id are sent, so nothing that already went out is
 * sent twice.
 */
export type RetryOutcome =
  | { ok: false; reason: 'not_found' | 'nothing_to_retry' | 'read_failed' | 'write_failed'; message?: string }
  | { ok: true; status: 'published' | 'partial' | 'failed'; results: PublishResult[]; allRetryable: boolean }

export async function retryFailedPlatforms(db: SupabaseClient, postId: string, actingUserId?: string): Promise<RetryOutcome> {
  const { data: post, error } = await db
    .from('posts')
    .select('id, user_id, platforms, platform_post_ids, platform_errors, content, scheduled_at, destinations, workspace_id, media_urls, metadata, recurrence_parent_id, status')
    .eq('id', postId)
    .maybeSingle()
  if (error) return { ok: false, reason: 'read_failed', message: error.message }
  if (!post) return { ok: false, reason: 'not_found' }

  const existing: Record<string, string> = post.platform_post_ids ?? {}
  const failed: string[] = (post.platforms ?? []).filter((p: string) => !existing[p])
  if (failed.length === 0) return { ok: false, reason: 'nothing_to_retry' }

  const { ownerId, accountWorkspaceId } = await accountScopeFor(db, post.workspace_id, actingUserId ?? post.user_id)
  const results = await publishToAll(
    ownerId, failed, post.content, post.destinations ?? {}, accountWorkspaceId, {},
    postMediaUrls(post.media_urls), await publishOptionsFor(db, post, { ownerId, accountWorkspaceId }),
  )

  const ids = { ...existing }
  const errors: Record<string, string> = { ...(post.platform_errors ?? {}) }
  for (const r of results) {
    if (r.success && r.postId) { ids[r.platform] = r.postId; delete errors[r.platform] }
    else if (!r.success) errors[r.platform] = r.userError ?? r.error ?? 'Failed'
  }
  const all: string[] = post.platforms ?? []
  const status = all.every(p => !!ids[p]) ? 'published' : all.some(p => !!ids[p]) ? 'partial' : 'failed'
  const update: Record<string, unknown> = {
    platform_post_ids: ids,
    platform_errors: Object.keys(errors).length ? errors : null,
    status,
  }
  if (status === 'published') update.published_at = new Date().toISOString()
  const { error: writeErr } = await db.from('posts').update(update).eq('id', postId)
  if (writeErr) return { ok: false, reason: 'write_failed', message: writeErr.message }

  const stillFailed = results.filter(r => !r.success)
  return { ok: true, status, results, allRetryable: stillFailed.length > 0 && stillFailed.every(r => r.retryable) }
}
