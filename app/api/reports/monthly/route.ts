export const dynamic = 'force-dynamic'
export const maxDuration = 60
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { resolveWorkspaceAccess } from '@/lib/team-workspaces'
import { selectAll } from '@/lib/supabase-paging'
import { refreshEngagement } from '@/lib/engagement'
import { monthRange, reportCsv, reportRows, reportTime, summarize, type ReportPost } from '@/lib/client-report'
import { resolveWorkspacePlan } from '@/lib/plan'

// GET /api/reports/monthly?workspace=<id>&month=YYYY-MM[&format=page]
// A month of one workspace's sent and failed posts: a CSV on every plan, or
// (format=page) the data behind the report that prints as a PDF, which comes
// with Agency. Anyone with access to the workspace may read it.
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
  const workspaceId = sp.get('workspace') || ''
  const month = sp.get('month') || ''
  const range = monthRange(month)
  if (!workspaceId || !range) return NextResponse.json({ error: 'workspace and month (YYYY-MM) are required' }, { status: 400 })

  const db = getSupabaseAdmin()
  const access = await resolveWorkspaceAccess(db, user, workspaceId)
  if (!access) return NextResponse.json({ error: 'No access to this workspace' }, { status: 403 })

  const asPage = sp.get('format') === 'page'
  if (asPage && (await resolveWorkspacePlan(db, access.ownerId, workspaceId)) !== 'agency') {
    return NextResponse.json({ error: 'PDF reports come with Agency. The spreadsheet is on every plan.' }, { status: 403 })
  }

  const { data: ws, error: wsErr } = await db.from('workspaces').select('*').eq('id', workspaceId).maybeSingle()
  if (wsErr) console.warn('[reports/monthly] workspace read failed', wsErr.message)
  const name = (ws?.client_name as string) || (ws?.name as string) || 'Workspace'

  // Read a little either side, then keep the posts whose report time is in the month.
  const cols = 'id, content, platforms, status, scheduled_at, published_at, platform_post_ids, platform_errors, bluesky_stats, mastodon_stats, workspace_id'
  let rows: Array<ReportPost & { workspace_id: string | null }>
  try {
    rows = await selectAll('reports/monthly posts', () => {
      let q = db.from('posts').select(cols).in('status', ['published', 'partial', 'failed'])
        .or(`and(published_at.gte.${range.start},published_at.lt.${range.end}),and(published_at.is.null,scheduled_at.gte.${range.start},scheduled_at.lt.${range.end})`)
      q = access.isPersonal ? q.eq('user_id', access.ownerId) : q.eq('workspace_id', workspaceId)
      return q.order('id')
    })
  } catch (e) {
    console.warn('[reports/monthly]', (e as Error).message)
    return NextResponse.json({ error: 'Could not read posts' }, { status: 500 })
  }
  const posts = rows.filter(p => {
    if (access.isPersonal && p.workspace_id && p.workspace_id !== workspaceId) return false
    const t = reportTime(p)
    return !!t && t >= range.start && t < range.end
  })

  // Fresh likes, reposts and replies before writing (stale over 6 hours).
  await refreshEngagement(db, posts, access)

  if (asPage) return NextResponse.json({ workspace: name, month, by_platform: summarize(posts), posts: reportRows(posts) })
  const file = `${name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'report'}-${month}.csv`
  return new NextResponse(reportCsv(name, month, posts), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${file}"` },
  })
}
