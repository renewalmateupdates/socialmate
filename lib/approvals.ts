import type { SupabaseClient } from '@supabase/supabase-js'
import { inngest } from '@/lib/inngest'
import { logActivity } from '@/lib/workspace-activity'
import { isWithClient, withClientReview } from '@/lib/client-link'

/**
 * Saying yes or no to a post that waits for one. The workspace's owner does it
 * on /approvals and a client on their own page (lib/client-link.ts); both come
 * through here, so the two can't drift apart.
 */
export const REVIEW_COLUMNS = 'id, user_id, workspace_id, content, platforms, status, scheduled_at, media_urls, metadata'
export type ReviewPost = {
  id: string; user_id: string; workspace_id: string; content: string | null; platforms: string[] | null
  status: string; scheduled_at: string | null; media_urls: string[] | null; metadata: Record<string, unknown> | null
}
export type Reviewer = { ownerId: string; client: string | null }
export type ReviewAnswer = { ok: true; postNow?: boolean } | { ok: false; status: number; error: string }

const GONE: ReviewAnswer = { ok: false, status: 409, error: 'This post was already answered.' }
const preview = (text: string | null) => (text || '').substring(0, 80) + ((text || '').length > 80 ? '...' : '')

/** The author, and the owner too when a client answered and someone else wrote it. */
async function tell(db: SupabaseClient, post: ReviewPost, by: Reviewer, note: { type: string; title: string; message: string; href: string }) {
  const people = by.client ? Array.from(new Set([post.user_id, by.ownerId])) : post.user_id === by.ownerId ? [] : [post.user_id]
  if (people.length === 0) return
  const { error } = await db.from('notifications').insert(people.map(user_id => ({
    user_id, type: note.type, title: note.title, message: note.message, is_read: false,
    data: { href: note.href, post_id: post.id }, created_at: new Date().toISOString(),
  })))
  if (error) console.error('[approvals] notification not saved:', error.message)
}

/**
 * Scheduled, with its wake-up queued. A post with no time, or whose time passed
 * while it waited, goes out now: the publish job sends anything due at once.
 */
export async function approvePost(db: SupabaseClient, post: ReviewPost, by: Reviewer): Promise<ReviewAnswer> {
  const postNow     = !post.scheduled_at || Date.parse(post.scheduled_at) <= Date.now()
  const scheduledAt = post.scheduled_at ?? new Date().toISOString()
  const { data, error } = await db
    .from('posts')
    .update({
      status: 'scheduled', approval_status: 'approved', scheduled_at: scheduledAt,
      ...(isWithClient(post.metadata) && { metadata: { ...post.metadata, client_review: by.client ? 'approved' : 'skipped' } }),
    })
    .eq('id', post.id).eq('status', 'pending_approval').select('id')
  if (error) return { ok: false, status: 500, error: error.message }
  if (!data?.length) return GONE

  try {
    await inngest.send({ name: 'post/scheduled', data: { postId: post.id, scheduledAt } })
  } catch (err) {
    console.error('[approve] Failed to send post/scheduled event:', err)
  }
  await tell(db, post, by, {
    type: 'post_approved',
    title: by.client ? `${by.client} approved a post ✓` : 'Post approved ✓',
    message: `${by.client ? 'The' : 'Your'} post was approved and ${postNow ? 'is going out now' : 'scheduled'}: "${preview(post.content)}"`,
    href: '/queue',
  })
  await logActivity({
    workspace_id: post.workspace_id, user_id: by.ownerId, action: 'post.approved', entity_type: 'post', entity_id: post.id,
    metadata: { platforms: post.platforms, new_status: 'scheduled', ...(by.client && { by_client: true }) },
  })
  return { ok: true, postNow }
}

/** Back to drafts with the reason, for its author to edit and send again. */
export async function returnPost(db: SupabaseClient, post: ReviewPost, by: Reviewer, reason: string | null): Promise<ReviewAnswer> {
  const { client_review: _, ...metadata } = post.metadata ?? {}
  const { data, error } = await db
    .from('posts')
    .update({ status: 'draft', approval_status: 'rejected', rejection_reason: reason, ...(isWithClient(post.metadata) && { metadata }) })
    .eq('id', post.id).eq('status', 'pending_approval').select('id')
  if (error) return { ok: false, status: 500, error: error.message }
  if (!data?.length) return GONE

  const text = `Post returned for edits: "${preview(post.content)}"`
  await tell(db, post, by, {
    type: 'post_rejected',
    title: by.client ? `${by.client} asked for a change` : 'Post returned for edits',
    message: reason ? `${text} Reason: ${reason}` : text,
    href: '/drafts',
  })
  await logActivity({
    workspace_id: post.workspace_id, user_id: by.ownerId, action: 'post.rejected', entity_type: 'post', entity_id: post.id,
    metadata: { reason, ...(by.client && { by_client: true }) },
  })
  return { ok: true }
}

/** The owner's yes to a team member's post, in a workspace whose client has the last word. */
export async function passToClient(db: SupabaseClient, post: ReviewPost): Promise<ReviewAnswer> {
  const { data, error } = await db
    .from('posts').update({ metadata: withClientReview(post.metadata) })
    .eq('id', post.id).eq('status', 'pending_approval').select('id')
  if (error) return { ok: false, status: 500, error: error.message }
  return data?.length ? { ok: true } : GONE
}
