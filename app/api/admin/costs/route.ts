export const dynamic = 'force-dynamic'
export const maxDuration = 60
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { AI_REFUND_EVENT } from '@/lib/ai-credits'
import { AI_CALL_EVENT, aiSpend, type AiCall } from '@/lib/ai-usage'
import { percentOf, readAllowances, usedOf } from '@/lib/allowances'
import { monthly, priceOf, readPaidCosts, stripeFees } from '@/lib/paid-costs'
import { getStripe } from '@/lib/stripe'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

/** What is left of each free allowance, what is paid for, and what this month's AI came to, by feature. */
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const db = getSupabaseAdmin()
  const now = new Date()
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
  try {
    const [allowances, calls, refunds, paid, fees] = await Promise.all([
      readAllowances(db, now),
      selectAll<{ created_at: string; metadata: AiCall }>('AI calls', () =>
        oldestFirst(db.from('usage_events').select('id, created_at, metadata').eq('event_type', AI_CALL_EVENT).gte('created_at', since))),
      selectAll<{ metadata: { cost?: number } }>('AI refunds', () =>
        oldestFirst(db.from('usage_events').select('id, created_at, metadata').eq('event_type', AI_REFUND_EVENT).gte('created_at', since))),
      readPaidCosts(db, now),
      stripeFees(getStripe(), now).catch((err: unknown) => { console.warn('[costs] Stripe not read:', err instanceof Error ? err.message : err); return null }),
    ])
    return NextResponse.json({
      readAt: now.toISOString(), ai: aiSpend(calls),
      allowances: allowances.map(a => ({ ...a, percent: percentOf(a), text: usedOf(a) })),
      paid: paid && { costs: paid.map(c => ({ name: c.name, price: priceOf(c), note: c.note ?? null })), monthly: monthly(paid) },
      fees,
      refunds: { times: refunds.length, credits: refunds.reduce((sum, r) => sum + (r.metadata?.cost ?? 0), 0) },
    })
  } catch (err) {
    console.error('[costs]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Could not read the costs. Try again in a minute.' }, { status: 500 })
  }
}
