export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { approvePost, passToClient, REVIEW_COLUMNS, type ReviewPost } from '@/lib/approvals'
import { isWithClient, waitsForClient } from '@/lib/client-link'
import { resolveWorkspaceAccess } from '@/lib/team-workspaces'
import { getSignedInUser } from '@/lib/mfa'

function getSupabase() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: async () => (await cookies()).getAll(),
        setAll: async (cookiesToSet) => {
          const store = await cookies()
          cookiesToSet.forEach(({ name, value, options }) => store.set(name, value, options))
        },
      },
    }
  )
}

/**
 * PATCH /api/posts/[id]/approve
 * Approves a pending_approval post.
 * Caller must be the workspace owner.
 * Sets status = 'scheduled' and fires Inngest post/scheduled. A post with no
 * time goes out now: the submitter asked to post it, and the owner just said
 * yes. (It used to become a 'draft' owned by the submitter, which the owner's
 * /drafts never lists and the submitter's role cannot publish: a dead end.)
 * Sends in-app notification to post submitter.
 */
export async function PATCH(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = getSupabase()
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = getSupabaseAdmin()

  const { data, error } = await admin.from('posts').select(REVIEW_COLUMNS).eq('id', id).maybeSingle()
  if (error) return NextResponse.json({ error: 'The post could not be read. Try again.' }, { status: 500 })
  const post = data as ReviewPost | null
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 })
  if (post.status !== 'pending_approval') return NextResponse.json({ error: 'Post is not pending approval' }, { status: 400 })

  const access = await resolveWorkspaceAccess(admin, user, post.workspace_id)
  if (access?.role !== 'owner') {
    return NextResponse.json({ error: 'Only the workspace owner can approve posts' }, { status: 403 })
  }

  // A team member's post in a workspace whose client approves posts: the
  // owner's yes sends it on to them. Pressing it again approves for the client.
  let toClient = false
  try {
    toClient = !isWithClient(post.metadata) && await waitsForClient(admin, access)
  } catch (err) {
    console.error('[approve]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Something went wrong. Try again in a moment.' }, { status: 500 })
  }
  const result = toClient ? await passToClient(admin, post) : await approvePost(admin, post, { ownerId: user.id, client: null })
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json(toClient
    ? { success: true, status: 'pending_approval', sentToClient: true }
    : { success: true, status: 'scheduled', postNow: result.postNow })
}
