export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { returnPost, REVIEW_COLUMNS, type ReviewPost } from '@/lib/approvals'
import { ownsWorkspace } from '@/lib/team-workspaces'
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
 * PATCH /api/posts/[id]/reject
 * Rejects a pending_approval post.
 * Caller must be the workspace owner.
 * Sets status = 'draft' so the submitter can edit and resubmit.
 * Optional body: { reason?: string }
 * Sends in-app notification to post submitter with rejection reason.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  const supabase = getSupabase()
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const reason: string | undefined = body?.reason?.trim() || undefined

  const admin = getSupabaseAdmin()

  const { data, error } = await admin.from('posts').select(REVIEW_COLUMNS).eq('id', id).maybeSingle()
  if (error) return NextResponse.json({ error: 'The post could not be read. Try again.' }, { status: 500 })
  const post = data as ReviewPost | null
  if (!post) return NextResponse.json({ error: 'Post not found' }, { status: 404 })
  if (post.status !== 'pending_approval') return NextResponse.json({ error: 'Post is not pending approval' }, { status: 400 })
  if (!(await ownsWorkspace(admin, user, post.workspace_id))) {
    return NextResponse.json({ error: 'Only the workspace owner can reject posts' }, { status: 403 })
  }

  const result = await returnPost(admin, post, { ownerId: user.id, client: null }, reason ?? null)
  return result.ok ? NextResponse.json({ success: true }) : NextResponse.json({ error: result.error }, { status: result.status })
}
