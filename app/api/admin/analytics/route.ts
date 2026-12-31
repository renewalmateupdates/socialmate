export const dynamic = 'force-dynamic'
export const maxDuration = 60
import { NextRequest, NextResponse } from 'next/server'
import { adminAccountId } from '@/lib/admin-account'
import { requireAdmin } from '@/lib/admin-auth'
import { referrerHost } from '@/lib/attribution'
import { isInternalEmail } from '@/lib/internal-accounts'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'
import { speedSummary, visitSummary, type Row } from '@/lib/visit-summary'
import { PAGE_SPEED_EVENT, PAGE_VIEW_EVENT, VISIT_DAYS_KEPT, type Speed, type View } from '@/lib/visits'

const DAY = 86_400_000
const RANGES = [1, 7, 30, VISIT_DAYS_KEPT]

/** ?days=1|7|30|90. ?show=speed answers the page speed, with ?device=Phone|Computer; otherwise the visits. */
export async function GET(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const asked = Number(req.nextUrl.searchParams.get('days'))
  const days = RANGES.includes(asked) ? asked : 7
  const device = req.nextUrl.searchParams.get('device')
  const db = getSupabaseAdmin()
  const now = Date.now()
  const from = now - days * DAY
  try {
    const owner = await adminAccountId(db)
    const read = <T,>(event: string, start: number, end: number) => selectAll<Row<T>>(event, () => oldestFirst(db.from('usage_events')
      .select('id, created_at, metadata').eq('user_id', owner).eq('event_type', event)
      .gte('created_at', new Date(start).toISOString()).lt('created_at', new Date(end).toISOString())))

    if (req.nextUrl.searchParams.get('show') === 'speed') {
      const rows = await read<Speed>(PAGE_SPEED_EVENT, from, now)
      return NextResponse.json({ readAt: new Date(now).toISOString(), days, speed: speedSummary(device ? rows.filter(r => r.metadata.device === device) : rows, days, now) })
    }

    const { data: oldest, error } = await db.from('usage_events').select('created_at').eq('user_id', owner).eq('event_type', PAGE_VIEW_EVENT)
      .order('created_at', { ascending: true }).limit(1)
    if (error) throw new Error(`first visit not read: ${error.message}`)
    const since: string | null = oldest?.[0]?.created_at ?? null
    // Half a stretch of counting would make any week look like growth.
    const comparable = since !== null && Date.parse(since) <= from - days * DAY
    const [rows, before, joined] = await Promise.all([
      read<View>(PAGE_VIEW_EVENT, from, now),
      comparable ? read<View>(PAGE_VIEW_EVENT, from - days * DAY, from) : null,
      selectAll<Row<Record<string, string>> & { user_id: string }>('sign-ups', () => oldestFirst(db.from('usage_events')
        .select('id, user_id, created_at, metadata').eq('event_type', 'funnel_signup_completed').gte('created_at', new Date(from).toISOString()))),
    ])
    const ids = Array.from(new Set(joined.map(j => j.user_id)))
    const ours = new Set<string>()
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error: failed } = await db.from('profiles').select('id, email').in('id', ids.slice(i, i + 100))
      if (failed) throw new Error(`profiles not read: ${failed.message}`)
      for (const p of data ?? []) if (isInternalEmail(p.email)) ours.add(p.id)
    }
    const people = joined.filter(j => !ours.has(j.user_id))
    const count = (name: (m: Record<string, string>) => string) => {
      const by = new Map<string, number>()
      for (const j of people) { const n = name(j.metadata ?? {}); by.set(n, (by.get(n) ?? 0) + 1) }
      return Array.from(by, ([n, c]) => ({ name: n, count: c })).sort((a, b) => b.count - a.count).slice(0, 40)
    }
    return NextResponse.json({
      readAt: new Date(now).toISOString(), days, since, visits: visitSummary(rows, before, days, now),
      signups: {
        count: people.length,
        sources: count(m => m.utm_source || m.referrer_host || referrerHost(m.referrer) || 'Not recorded'),
        landings: count(m => (m.landing || 'Not recorded').split('?')[0]),
      },
    })
  } catch (err) {
    console.error('[admin/analytics]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Could not read the visits. Try again in a minute.' }, { status: 500 })
  }
}
