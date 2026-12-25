export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/**
 * The two numbers under the homepage's hero. Every visit asks for them, so they are counted
 * in the database and not read out of it, and one answer serves everyone for an hour: this
 * used to read every account's plan for each visitor (Dec 25, 2026).
 *
 * Accounts include ours. It says how many accounts exist, not how many are active: those
 * ratios leave ours out, on /admin/funnel and /admin/overview.
 */
export async function GET() {
  const db = getSupabaseAdmin()
  const [accounts, posts] = await Promise.all([
    db.from('user_settings').select('user_id', { count: 'exact', head: true }),
    db.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'published'),
  ])
  const error = accounts.error ?? posts.error
  if (error) console.warn('[stats/public] not counted:', error.message)
  return NextResponse.json(
    { total: accounts.count ?? 0, posts_published: posts.count ?? 0 },
    { headers: { 'Cache-Control': error ? 'no-store' : 'public, s-maxage=3600, stale-while-revalidate=86400' } },
  )
}
