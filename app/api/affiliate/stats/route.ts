export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { partnerFigures } from '@/lib/affiliate-balance'
import { partnerTier } from '@/lib/partner-rate'
import { getSignedInUser } from '@/lib/mfa'

const ADMIN_EMAIL_ADDR = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'

function getAdminSupabase() {
  return createClient<any>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function GET(req: NextRequest) {
  const cookieStore = await cookies()
  const { searchParams } = new URL(req.url)
  const isAdmin = searchParams.get('admin') === 'true'

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const adminSupabase = getAdminSupabase()

  // Admin view — all applications
  if (isAdmin) {
    if (user.email !== ADMIN_EMAIL_ADDR) {
      return NextResponse.json({ forbidden: true }, { status: 403 })
    }
    const [{ data: applications }, { data: profiles }] = await Promise.all([
      adminSupabase.from('affiliates').select('*').order('applied_at', { ascending: false }),
      adminSupabase.from('affiliate_profiles').select('id, user_id'),
    ])
    const profileOf = new Map((profiles ?? []).map(p => [p.user_id, p.id as string]))
    const partners = (applications ?? []).map(a => ({ id: profileOf.get(a.user_id) ?? null, user_id: a.user_id as string | null }))
    try {
      const figures = await partnerFigures(adminSupabase, partners)
      return NextResponse.json({
        applications: (applications ?? []).map((a, i) => {
          const f = figures(partners[i])
          return { ...a, active_referral_count: f.active_referral_count, commission_rate: f.commission_rate, total_earnings: f.total_earnings_cents / 100 }
        }),
      })
    } catch (err) {
      console.error('[affiliate/stats] list not shown:', err instanceof Error ? err.message : err)
      return NextResponse.json({ error: "Couldn't load the partners' figures. Try again in a minute." }, { status: 503 })
    }
  }

  // User view — own record
  const { data: affiliate } = await adminSupabase
    .from('affiliates')
    .select('*')
    .eq('user_id', user.id)
    .single()

  if (!affiliate) {
    return NextResponse.json({ affiliate: null })
  }

  const { data: settings } = await adminSupabase
    .from('user_settings')
    .select('referral_code')
    .eq('user_id', user.id)
    .single()

  const { data: conversions } = await adminSupabase
    .from('referral_conversions')
    .select('*')
    .eq('affiliate_user_id', user.id)
    .order('converted_at', { ascending: false })

  const { data: profile } = await adminSupabase
    .from('affiliate_profiles')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle()
  const me = { id: (profile?.id as string | undefined) ?? null, user_id: user.id }
  let figures: ReturnType<Awaited<ReturnType<typeof partnerFigures>>>
  try {
    figures = (await partnerFigures(adminSupabase, [me]))(me)
  } catch (err) {
    console.error('[affiliate/stats] not shown:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "Couldn't load your figures just now. Try again in a minute." }, { status: 503 })
  }
  const { label: commissionLabel, nextTier } = partnerTier(figures.active_referral_count, figures.commission_rate)

  return NextResponse.json({
    affiliate: { ...affiliate, ...figures },
    referral_code: settings?.referral_code ?? null,
    conversions: conversions ?? [],
    commission_label: commissionLabel,
    next_tier: nextTier,
  })
}