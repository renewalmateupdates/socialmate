export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { approvePost, returnPost, REVIEW_COLUMNS, type ReviewPost } from '@/lib/approvals'
import { findClientLink, isClientToken, isWithClient, reviewStamp } from '@/lib/client-link'
import { typed } from '@/lib/open-forms'

/**
 * A client's answer to one post on their page: { postId, stamp, answer, note }.
 * The link is the permission, and it reaches only posts in its own workspace
 * that were sent to the client.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'Unsupported request' }, { status: 415 })
  }
  const body = await request.json().catch(() => ({}))
  const answer = body.answer
  if (!isClientToken(body.postId) || (answer !== 'approve' && answer !== 'change')) {
    return NextResponse.json({ error: 'That answer could not be read. Reload the page and try again.' }, { status: 400 })
  }
  const note = typed(body.note, 1000)
  if (answer === 'change' && !note) return NextResponse.json({ error: 'Say what to change.' }, { status: 400 })

  const db = getSupabaseAdmin()
  try {
    const link = await findClientLink(db, token)
    if (!link || !link.approvals) return NextResponse.json({ error: 'This link is no longer on. Ask for a new one.' }, { status: 404 })

    const { data, error } = await db.from('posts').select(REVIEW_COLUMNS)
      .eq('id', body.postId).eq('workspace_id', link.workspaceId).maybeSingle()
    if (error) throw new Error(error.message)
    const post = data as ReviewPost | null
    if (!post || post.status !== 'pending_approval' || !isWithClient(post.metadata)) {
      return NextResponse.json({ error: 'This post was already answered or taken back.', gone: true }, { status: 409 })
    }
    if (body.stamp !== reviewStamp(post)) {
      return NextResponse.json({ error: 'This post changed since you opened the page. Here is the new version.', changed: true }, { status: 409 })
    }

    const by = { ownerId: link.ownerId, client: link.clientName }
    const result = answer === 'approve' ? await approvePost(db, post, by) : await returnPost(db, post, by, note)
    return result.ok
      ? NextResponse.json({ success: true, postNow: !!result.postNow })
      : NextResponse.json({ error: result.status === 500 ? 'Something went wrong. Try again in a moment.' : result.error }, { status: result.status })
  } catch (err) {
    console.error('[client/review]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Something went wrong. Try again in a moment.' }, { status: 500 })
  }
}
