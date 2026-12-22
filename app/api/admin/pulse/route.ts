export const dynamic = 'force-dynamic'
export const maxDuration = 30
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { loadAccountFacts, oldestFirst, selectAll } from '@/lib/admin-metrics'
import { COMPOSER_EVENTS, byDay, lastEasternDays, leakStages } from '@/lib/admin-pulse'

// GET /api/admin/pulse
// The Bridge's own readings. Customers only, like every other admin count.

const FEED: Record<string, string> = {
  funnel_signup_completed:  'signed up',
  funnel_connect_succeeded: 'connected',
  funnel_connect_failed:    'could not connect',
  funnel_post_scheduled:    'scheduled a post',
  funnel_post_published:    'published',
  funnel_post_failed:       'had a post refused',
  funnel_tiktok_post_done:  'sent a TikTok',
  funnel_tiktok_post_failed: 'had a TikTok fail',
}
const BAD = new Set(['funnel_connect_failed', 'funnel_post_failed', 'funnel_tiktok_post_failed'])
const LEAK_DAYS = 30
const CHART_DAYS = 14

type EventRow = { user_id: string; event_type: string; metadata: Record<string, unknown> | null; created_at: string }

export async function GET() {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const db = getSupabaseAdmin()
  const now = Date.now()
  const leakSince  = new Date(now - LEAK_DAYS * 86_400_000).toISOString()
  // A day more than the chart shows: Eastern days start before UTC's do.
  const chartSince = new Date(now - (CHART_DAYS + 1) * 86_400_000).toISOString()

  try {
    const [facts, went, planned, events, paid] = await Promise.all([
      loadAccountFacts(db),
      selectAll<{ user_id: string; published_at: string }>('posts (went out)', () => oldestFirst(db.from('posts')
        .select('user_id, published_at').in('status', ['published', 'partial']).gte('published_at', chartSince))),
      selectAll<{ user_id: string }>('posts (planned)', () => oldestFirst(db.from('posts')
        .select('user_id').eq('status', 'scheduled').gte('created_at', leakSince))),
      selectAll<EventRow>('usage_events', () => oldestFirst(db.from('usage_events')
        .select('user_id, event_type, metadata, created_at')
        .in('event_type', Array.from(new Set([...Object.keys(FEED), ...COMPOSER_EVENTS])))
        .gte('created_at', leakSince))),
      selectAll<{ owner_id: string }>('workspaces', () => oldestFirst(db.from('workspaces').select('owner_id').neq('plan', 'free'))),
    ])

    const customers = facts.customers.filter(u => u.id !== admin.id)
    const emailOf = new Map(customers.map(u => [u.id, u.email ?? 'no email']))
    const payers = new Set(paid.map(w => w.owner_id))

    // A post_scheduled event also covers someone whose scheduled post has gone.
    const posted = new Set(facts.published)
    for (const p of planned) posted.add(p.user_id)
    for (const e of events) if (e.event_type === 'funnel_post_scheduled') posted.add(e.user_id)
    const opened = new Set(events.filter(e => COMPOSER_EVENTS.includes(e.event_type)).map(e => e.user_id))
    const recent = customers.filter(u => u.created_at >= leakSince).map(u => u.id)

    const feed = events.filter(e => FEED[e.event_type] && emailOf.has(e.user_id)).slice(-40).reverse().map(e => ({
      at: e.created_at, userId: e.user_id, email: emailOf.get(e.user_id)!, did: FEED[e.event_type], bad: BAD.has(e.event_type),
      detail: typeof e.metadata?.platform === 'string' ? e.metadata.platform : null,
    }))

    return NextResponse.json({
      generatedAt: new Date(now).toISOString(),
      totals: {
        customers: customers.length,
        connected: customers.filter(u => facts.connected.has(u.id)).length,
        published: customers.filter(u => facts.published.has(u.id)).length,
        paying:    customers.filter(u => payers.has(u.id)).length,
      },
      days: byDay(lastEasternDays(CHART_DAYS, now), customers.map(u => u.created_at),
        went.filter(p => emailOf.has(p.user_id)).map(p => p.published_at)),
      leak: { days: LEAK_DAYS, ...leakStages(recent, { connected: facts.connected, opened, posted }) },
      feed,
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    console.error('[admin/pulse]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
