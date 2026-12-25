export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { inngest } from '@/lib/inngest'
import { failPost } from '@/lib/publish/outcome'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'

const ADMIN_EMAIL = 'socialmatehq@gmail.com'
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'

export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user || user.email !== ADMIN_EMAIL) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Find all posts stuck in scheduled state past their scheduled_at
  const now = new Date().toISOString()
  const { data: stuckPosts, error } = await getSupabaseAdmin()
    .from('posts')
    .select('id, content, platforms, scheduled_at, user_id')
    .eq('status', 'scheduled')
    .lt('scheduled_at', now)
    .order('scheduled_at', { ascending: true })
    .limit(50)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!stuckPosts || stuckPosts.length === 0) {
    return NextResponse.json({ message: 'No stuck posts found', rescued: 0 })
  }

  const results: { postId: string; status: string; error?: string; detail?: string }[] = []

  for (const post of stuckPosts) {
    try {
      const res = await fetch(`${APP_URL}/api/posts/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-internal-key': process.env.CRON_SECRET || '' },
        body: JSON.stringify({ postId: post.id }),
      })
      // Our own key was refused, which says nothing about any post: force none of them.
      if (res.status === 401) return NextResponse.json({ error: 'The publish route refused our key. Check CRON_SECRET.', results }, { status: 500 })
      const data = await res.json().catch(() => ({}))
      if (data.status === 'partial' || data.status === 'retrying') {
        results.push({ postId: post.id, status: data.status })
      } else if (res.ok) {
        results.push({ postId: post.id, status: 'published' })
      } else if (data.status !== 'failed' && (res.status === 409 || data.publishedOk)) {
        // Being sent by something else, or sent already with its status behind.
        // Forcing either to failed would be untrue.
        results.push({ postId: post.id, status: 'left', error: data.error, detail: data.detail })
      } else {
        // Refused everywhere, or no usable answer: never left as 'scheduled'.
        await failPost(getSupabaseAdmin(), post.id, event => inngest.send(event))
        results.push({ postId: post.id, status: 'force-failed', error: data.error, detail: data.detail })
      }
    } catch (err) {
      results.push({ postId: post.id, status: 'error', error: String(err) })
    }
  }

  const published   = results.filter(r => r.status === 'published' || r.status === 'partial').length
  const forceFailed = results.filter(r => r.status === 'force-failed').length
  const errored     = results.filter(r => r.status === 'error').length

  return NextResponse.json({
    total: stuckPosts.length,
    published,
    force_failed: forceFailed,
    errored,
    results,
  })
}

// GET — just show how many are stuck (safe to call any time)
export async function GET(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user || user.email !== ADMIN_EMAIL) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const now = new Date().toISOString()
  const { count, data } = await getSupabaseAdmin()
    .from('posts')
    .select('id, scheduled_at, platforms, user_id', { count: 'exact' })
    .eq('status', 'scheduled')
    .lt('scheduled_at', now)
    .order('scheduled_at', { ascending: true })
    .limit(50)

  return NextResponse.json({ stuck: count ?? 0, posts: data })
}
