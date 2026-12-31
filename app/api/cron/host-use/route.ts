export const dynamic = 'force-dynamic'
export const maxDuration = 30
import { NextRequest, NextResponse } from 'next/server'
import { recordHostUse } from '@/lib/host-use'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { PAGE_SPEED_EVENT, PAGE_VIEW_EVENT, VISIT_DAYS_KEPT } from '@/lib/visits'

/** Every hour, from server/start.mjs and only off Vercel: how much of the host's free amount is used. */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const db = getSupabaseAdmin()
  // Once a day, the visits the Privacy Policy says are gone by now (lib/visits.ts).
  if (new Date().getUTCHours() === 7) {
    const { error } = await db.from('usage_events').delete().in('event_type', [PAGE_VIEW_EVENT, PAGE_SPEED_EVENT])
      .lt('created_at', new Date(Date.now() - VISIT_DAYS_KEPT * 86_400_000).toISOString())
    if (error) console.error('[host-use] old visits not deleted:', error.message)
  }
  try {
    return NextResponse.json({ dollars: await recordHostUse(db) })
  } catch (err) {
    console.error('[host-use]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Not recorded' }, { status: 500 })
  }
}
