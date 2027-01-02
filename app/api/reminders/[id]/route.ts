export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { inngest } from '@/lib/inngest'
import { getSignedInUser } from '@/lib/mfa'
import { countPublished } from '@/lib/post-activation'
import { markPosted, readySince, remindAgain, stopReminding } from '@/lib/reminder'
import { REMINDER } from '@/lib/reminder-platform'
import { supabaseForRequest } from '@/lib/request-supabase'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { canManagePost } from '@/lib/team-workspaces'

const FURTHEST_DAYS = 14

/** { action: 'posted' } | { action: 'later', at } | { action: 'stop' }, for one post that is waiting to be posted by hand. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, bearer } = await supabaseForRequest(request)
  const { data: { user } } = await getSignedInUser(supabase, bearer)
  if (!user) return NextResponse.json({ error: 'You were signed out. Sign in and try again.' }, { status: 401 })
  const { action, at } = await request.json().catch(() => ({}))

  const db = getSupabaseAdmin()
  const { data: post, error } = await db.from('posts').select('id, user_id, workspace_id, content, platforms, status, metadata').eq('id', id).maybeSingle()
  if (error) return NextResponse.json({ error: 'Something went wrong. Try again in a moment.' }, { status: 500 })
  if (!post || !(await canManagePost(db, user, post))) return NextResponse.json({ error: 'This post is not there any more.' }, { status: 404 })
  if (!readySince(post)) return NextResponse.json({ error: 'This one is already taken care of.', gone: true }, { status: 409 })

  try {
    let done = false
    if (action === 'posted') {
      done = await markPosted(db, post)
      // Their streak and first-post credits, as for any post that went out.
      if (done) await countPublished(db, { user_id: post.user_id }, { status: 'published', ids: { [REMINDER]: 'by hand' } }, 'reminder')
    } else if (action === 'later') {
      const when = new Date(typeof at === 'string' ? at : NaN), wait = when.getTime() - Date.now()
      if (!(wait > 0 && wait <= FURTHEST_DAYS * 86_400_000)) return NextResponse.json({ error: `Pick a time in the next ${FURTHEST_DAYS} days.` }, { status: 400 })
      done = await remindAgain(db, post, when)
      if (done) await inngest.send({ name: 'post/scheduled', data: { postId: post.id, scheduledAt: when.toISOString() } })
        .catch(err => console.error('[reminders] saved, but its wake-up was not queued:', err))
    } else if (action === 'stop') {
      done = await stopReminding(db, post)
    } else {
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
    }
    return done ? NextResponse.json({ success: true }) : NextResponse.json({ error: 'This one is already taken care of.', gone: true }, { status: 409 })
  } catch (err) {
    console.error('[reminders]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Something went wrong. Try again in a moment.' }, { status: 500 })
  }
}
