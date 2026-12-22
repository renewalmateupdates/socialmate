export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { internalIdsOf, listAllAuthUsers } from '@/lib/admin-metrics'
import { loadWaiting } from '@/lib/hq/socialmate'
import { lateJobs } from '@/lib/job-heartbeat'

// GET /api/admin/signals
// The numbers the admin rail shows on every screen: what is waiting on Joshua
// (the same list as HQ, last 7 days of feedback), customers' posts that failed
// in the last 24 hours, and daily jobs that missed their turn. Counts only.
export async function GET() {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const db = getSupabaseAdmin()
  try {
    const [{ waiting }, users, late] = await Promise.all([
      loadWaiting(db, new Date(Date.now() - 7 * 86_400_000).toISOString()),
      listAllAuthUsers(db),
      lateJobs(db),
    ])
    const ours = internalIdsOf(users)
    ours.add(admin.id)
    const { count, error } = await db.from('posts').select('id', { count: 'exact', head: true })
      .in('status', ['failed', 'partial'])
      .gte('updated_at', new Date(Date.now() - 86_400_000).toISOString())
      .not('user_id', 'in', `(${Array.from(ours).join(',')})`)
    if (error) throw new Error(`posts: ${error.message}`)
    return NextResponse.json({ waiting, failed24h: count ?? 0, lateJobs: late })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    console.error('[admin/signals]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
