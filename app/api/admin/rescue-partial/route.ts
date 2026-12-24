export const dynamic = 'force-dynamic'
// Up to 50 posts, one at a time, each with its platforms' 50 seconds.
export const maxDuration = 300
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { outcomeOf } from '@/lib/publish/outcome'
import { retryFailedPlatforms } from '@/lib/publish/retry-failed'
import { getSignedInUser } from '@/lib/mfa'

const ADMIN_EMAIL = 'socialmatehq@gmail.com'

// POST — re-try only the platforms that failed on partial posts
// Useful when a platform (e.g. X) failed due to a bug/quota issue and needs re-publishing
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

  // Optional: limit to posts after a certain date (default: today)
  const { since } = await req.json().catch(() => ({})) as { since?: string }
  const sinceDate = since ? new Date(since) : new Date()
  if (!since) { sinceDate.setDate(1); sinceDate.setHours(0, 0, 0, 0) }

  const { data: partialPosts, error } = await getSupabaseAdmin()
    .from('posts')
    .select('id, platforms, platform_post_ids')
    .eq('status', 'partial')
    .gte('scheduled_at', sinceDate.toISOString())
    .order('scheduled_at', { ascending: true })
    .limit(50)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!partialPosts || partialPosts.length === 0) {
    return NextResponse.json({ message: 'No partial posts found', retried: 0 })
  }

  const results: { postId: string; retriedPlatforms: string[]; status: string; errors?: Record<string, string> }[] = []

  for (const post of partialPosts) {
    const retried = (post.platforms ?? []).filter((p: string) => !post.platform_post_ids?.[p])
    const outcome = await retryFailedPlatforms(getSupabaseAdmin(), post.id)
    if (!outcome.ok) {
      results.push({ postId: post.id, retriedPlatforms: [], status: outcome.reason, ...(outcome.message && { errors: { read: outcome.message } }) })
      continue
    }
    const errors = outcomeOf(outcome.results).errors
    results.push({ postId: post.id, retriedPlatforms: retried, status: outcome.status, ...(Object.keys(errors).length > 0 && { errors }) })
  }

  const fullyPublished = results.filter(r => r.status === 'published').length
  const stillPartial   = results.filter(r => r.status === 'partial').length

  return NextResponse.json({
    total: partialPosts.length,
    fully_published: fullyPublished,
    still_partial: stillPartial,
    results,
  })
}

// GET — show how many partial posts exist this month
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

  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)

  const { count, data } = await getSupabaseAdmin()
    .from('posts')
    .select('id, scheduled_at, platforms, platform_post_ids, user_id', { count: 'exact' })
    .eq('status', 'partial')
    .gte('scheduled_at', monthStart.toISOString())
    .order('scheduled_at', { ascending: true })
    .limit(50)

  const summary = (data ?? []).map(p => ({
    id: p.id,
    scheduled_at: p.scheduled_at,
    succeeded: Object.keys(p.platform_post_ids ?? {}).join(', ') || 'none',
    failed: (p.platforms ?? []).filter((pl: string) => !p.platform_post_ids?.[pl]).join(', ') || 'none',
  }))

  return NextResponse.json({ partial_count: count ?? 0, posts: summary })
}
