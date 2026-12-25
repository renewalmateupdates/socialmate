export const dynamic = 'force-dynamic'
export const maxDuration = 60
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { AI_REFUND_EVENT } from '@/lib/ai-credits'
import { AI_CALL_EVENT, aiSpend, type AiCall } from '@/lib/ai-usage'
import { amount, percentOf, readAllowances } from '@/lib/allowances'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

/** What is left of each free allowance, and what this month's AI came to, by feature. */
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const db = getSupabaseAdmin()
  const now = new Date()
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
  try {
    const [allowances, calls, refunds] = await Promise.all([
      readAllowances(db, now),
      selectAll<{ created_at: string; metadata: AiCall }>('AI calls', () =>
        oldestFirst(db.from('usage_events').select('id, created_at, metadata').eq('event_type', AI_CALL_EVENT).gte('created_at', since))),
      selectAll<{ metadata: { cost?: number } }>('AI refunds', () =>
        oldestFirst(db.from('usage_events').select('id, created_at, metadata').eq('event_type', AI_REFUND_EVENT).gte('created_at', since))),
    ])
    return NextResponse.json({
      readAt: now.toISOString(), ai: aiSpend(calls),
      allowances: allowances.map(a => ({
        ...a, percent: percentOf(a), usedText: a.used === null ? null : amount(a.used, a.unit), limitText: amount(a.limit, a.unit),
      })),
      refunds: { times: refunds.length, credits: refunds.reduce((sum, r) => sum + (r.metadata?.cost ?? 0), 0) },
    })
  } catch (err) {
    console.error('[costs]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Could not read the costs. Try again in a minute.' }, { status: 500 })
  }
}
