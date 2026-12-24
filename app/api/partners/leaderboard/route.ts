export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { partnerFigures } from '@/lib/affiliate-balance'
import { getSignedInUser } from '@/lib/mfa'

function getAdminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

async function getAuthedUser() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )
  return getSignedInUser(supabase)
}

// ── GET — top opted-in affiliates sorted by total earnings ────────────────

export async function GET(_req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const db = getAdminSupabase()

  // The profile's own earnings and count columns are never written, so ranking by
  // them listed every partner at $0. The figures are worked out instead.
  const [{ data: entries, error: entriesErr }, { data: myProfile }] = await Promise.all([
    db
      .from('affiliate_profiles')
      .select('id, user_id, full_name, leaderboard_anonymous')
      .eq('leaderboard_opt_in', true)
      .eq('status', 'active'),
    db
      .from('affiliate_profiles')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle(),
  ])
  if (entriesErr) console.warn('[partners/leaderboard] profiles read failed:', entriesErr.message)

  let figures: Awaited<ReturnType<typeof partnerFigures>>
  try {
    figures = await partnerFigures(db, entries ?? [])
  } catch (err) {
    console.error('[partners/leaderboard] not shown:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "Couldn't load the leaderboard just now." }, { status: 503 })
  }

  const leaderboard = (entries ?? [])
    .map(e => ({ e, f: figures(e) }))
    .sort((a, b) => b.f.total_earnings_cents - a.f.total_earnings_cents)
    .slice(0, 10)
    .map(({ e, f }, i) => ({
      rank: i + 1,
      name: e.leaderboard_anonymous ? 'Anonymous Partner' : (e.full_name || 'Partner'),
      total_earnings_cents: f.total_earnings_cents,
      active_referral_count: f.active_referral_count,
      is_me: e.id === myProfile?.id,
    }))

  return NextResponse.json({ leaderboard })
}
