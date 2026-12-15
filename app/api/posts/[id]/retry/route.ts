export const dynamic = 'force-dynamic'
// Publishing a post with a video waits on each platform to process it
// (lib/publish/video.ts). 60 s is the longest any route here sets.
export const maxDuration = 60
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { retryFailedPlatforms } from '@/lib/publish/retry-failed'
import { canManagePost } from '@/lib/team-workspaces'
import { getSignedInUser } from '@/lib/mfa'

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  // Auth check via cookie session
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Fetch the post
  const { data: post, error: fetchError } = await getSupabaseAdmin()
    .from('posts')
    .select('id, user_id, platforms, platform_post_ids, content, scheduled_at, destinations, workspace_id, media_urls, metadata, recurrence_parent_id')
    .eq('id', id)
    .single()

  if (fetchError || !post) {
    return NextResponse.json({ error: 'Post not found' }, { status: 404 })
  }
  // The author, or the workspace's owner or an admin, may retry it.
  if (!(await canManagePost(getSupabaseAdmin(), user, post))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  // Retry only the failed platforms, with the post's media and choices
  // (lib/publish/retry-failed.ts, shared with the automatic retry).
  const outcome = await retryFailedPlatforms(getSupabaseAdmin(), id, user.id)
  if (!outcome.ok) {
    if (outcome.reason === 'nothing_to_retry') {
      return NextResponse.json({ error: 'No failed platforms to retry' }, { status: 400 })
    }
    return NextResponse.json({ error: outcome.message ?? 'Retry failed' }, { status: 500 })
  }
  return NextResponse.json({ status: outcome.status, results: outcome.results })
}
