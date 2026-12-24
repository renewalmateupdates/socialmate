export const dynamic = 'force-dynamic'
export const maxDuration = 30
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { selectAll } from '@/lib/supabase-paging'
import { PLAN_ANALYTICS_DAYS, resolveWorkspacePlan } from '@/lib/plan'
import { realWorkspaceId, resolveWorkspaceAccess } from '@/lib/team-workspaces'
import { refreshEngagement } from '@/lib/engagement'
import { allowedRange, analyticsStats, readSince, type StatPost } from '@/lib/analytics-stats'

// GET /api/analytics/stats?workspace=<id>&range=7|30|90|180&tz=<zone>[&refresh=1]
// The range is held to the plan (PLAN_ANALYTICS_DAYS). refresh=1 asks Bluesky
// and Mastodon for new numbers first, for posts not checked in 6 hours.
export async function GET(request: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: (s) => s.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } },
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const sp = request.nextUrl.searchParams
  const db = getSupabaseAdmin()
  const workspaceId = realWorkspaceId(sp.get('workspace'))
  const access = workspaceId ? await resolveWorkspaceAccess(db, user, workspaceId) : null
  if (workspaceId && !access) return NextResponse.json({ error: 'No access to this workspace' }, { status: 403 })

  const ownerId = access?.ownerId ?? user.id
  const historyDays = PLAN_ANALYTICS_DAYS[await resolveWorkspacePlan(db, ownerId, workspaceId)]
  const range = allowedRange(Number(sp.get('range')) || 30, historyDays)
  const now = new Date(), since = readSince(range, now)

  // The same posts the Queue and Calendar show for this workspace: all of a
  // client workspace, or everything the owner wrote plus what their team did.
  const mine = access && !access.isPersonal
    ? `workspace_id.eq.${access.workspaceId}`
    : access ? `user_id.eq.${ownerId},workspace_id.eq.${access.workspaceId}` : `user_id.eq.${ownerId}`
  const cols = 'id, content, platforms, status, scheduled_at, published_at, created_at, platform_post_ids, platform_errors, bluesky_stats, mastodon_stats, analytics'
  try {
    const posts = await selectAll<StatPost>('[analytics] posts', () => db.from('posts').select(cols)
      .in('status', ['published', 'partial', 'failed'])
      .or(mine)
      .or(`published_at.gte.${since},and(published_at.is.null,scheduled_at.gte.${since}),and(published_at.is.null,scheduled_at.is.null,created_at.gte.${since})`)
      .order('id'))
    if (sp.get('refresh') === '1') {
      await refreshEngagement(db, posts, { ownerId, accountWorkspaceId: access?.accountWorkspaceId ?? null }, 15_000)
    }
    return NextResponse.json({ ...analyticsStats(posts, { now, tz: sp.get('tz') ?? 'UTC', range }), history_days: historyDays })
  } catch (e) {
    console.warn('[analytics/stats]', (e as Error).message)
    return NextResponse.json({ error: 'Could not load your analytics. Try again.' }, { status: 500 })
  }
}
