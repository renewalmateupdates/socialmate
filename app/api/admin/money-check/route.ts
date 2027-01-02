export const dynamic = 'force-dynamic'
export const maxDuration = 60
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getStripe } from '@/lib/stripe'
import { checkMoney, GIVE_LOOK_BACK_DAYS } from '@/lib/money-check'

/** The daily check of Stripe against our books (lib/money-check.ts), now. POST, because it puts SM-Give's share right. `days` looks further back. */
export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const days = Math.min(730, Math.max(1, Number((await req.json().catch(() => ({}))).days) || GIVE_LOOK_BACK_DAYS))
  return NextResponse.json(await checkMoney(getSupabaseAdmin(), getStripe(), process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio', days))
}
