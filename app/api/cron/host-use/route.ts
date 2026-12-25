export const dynamic = 'force-dynamic'
export const maxDuration = 30
import { NextRequest, NextResponse } from 'next/server'
import { recordHostUse } from '@/lib/host-use'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/** Every hour, from server/start.mjs and only off Vercel: how much of the host's free amount is used. */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    return NextResponse.json({ dollars: await recordHostUse(getSupabaseAdmin()) })
  } catch (err) {
    console.error('[host-use]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Not recorded' }, { status: 500 })
  }
}
