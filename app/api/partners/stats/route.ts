export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { stripe } from '@/lib/stripe'
import { COUNTED_COMMISSIONS, partnerFigures, partnerMoney } from '@/lib/affiliate-balance'
import { ensurePartnerProfile, ensureReferralCode, partnerReferralLink } from '@/lib/partners'
import { partnerTier } from '@/lib/partner-rate'
import { COUPON_LENGTH } from '@/lib/promos'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'
import { getSignedInUser } from '@/lib/mfa'

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'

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
        setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )
  return getSignedInUser(supabase)
}

// ── GET — fetch affiliate stats (affiliate or admin) ─────────────────────

// The money is worked out from the ledger, and a read that fails throws. Saying
// so beats showing a partner $0.
export async function GET(req: NextRequest) {
  try {
    return await stats(req)
  } catch (err) {
    console.error('[partners/stats] not shown:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "Couldn't load the figures just now. Try again in a minute." }, { status: 503 })
  }
}

async function stats(req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const isAdmin    = searchParams.get('admin') === 'true'
  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'

  const db = getAdminSupabase()

  // ── Admin view: all affiliates + revenue summary ──────────────────────
  if (isAdmin) {
    if (user.email !== adminEmail) {
      return NextResponse.json({ forbidden: true }, { status: 403 })
    }

    const type = searchParams.get('type')

    if (type === 'revenue') {
      const [conversions, money] = await Promise.all([
        selectAll<{ affiliate_id: string; amount_cents: number; commission_cents: number; status: string }>('affiliate_conversions', () =>
          oldestFirst(db.from('affiliate_conversions').select('id, affiliate_id, amount_cents, commission_cents, status'))),
        partnerMoney(db),
      ])
      const gross       = conversions.reduce((s, c) => s + c.amount_cents, 0)
      const commissions = conversions.filter(c => COUNTED_COMMISSIONS.includes(c.status)).reduce((s, c) => s + c.commission_cents, 0)
      const forfeited   = conversions.filter(c => c.status === 'forfeited').reduce((s, c) => s + c.commission_cents, 0)
      // Earned and not paid out yet, held or not.
      const pending     = Array.from(new Set(conversions.map(c => c.affiliate_id))).map(money).reduce((s, m) => s + m.earnedCents - m.paidOutCents, 0)

      return NextResponse.json({
        revenue: {
          gross_revenue_cents:       gross,
          total_commissions_cents:   commissions,
          net_to_joshua_cents:       gross - commissions,
          pending_payouts_cents:     pending,
          forfeited_cents:           forfeited,
          sm_give_cents:             Math.floor(forfeited * 0.75),
        },
      })
    }

    const { data: affiliates, error: listErr } = await db
      .from('affiliate_profiles')
      .select('*')
      .order('created_at', { ascending: false })
    if (listErr) throw new Error(`affiliate_profiles: ${listErr.message}`)

    // The profile's own balance, earnings, count and rate columns are never
    // written, so every figure in the list is worked out instead.
    const figures = await partnerFigures(db, affiliates ?? [])
    return NextResponse.json({ affiliates: (affiliates ?? []).map(a => ({ ...a, ...figures(a) })) })
  }

  // ── Admin shortcut: return isAdmin flag so partner portal can redirect ──
  if (user.email === adminEmail) {
    return NextResponse.json({ isAdmin: true, profile: null })
  }

  // ── Affiliate view: own profile ───────────────────────────────────────
  let { data: profile } = await db
    .from('affiliate_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  // Approved before approval started creating the portal profile: create it
  // now, or the portal bounces them between onboarding and access-denied.
  if (!profile && user.email) {
    const { data: approved } = await db
      .from('affiliates')
      .select('full_name')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle()
    if (approved) {
      await ensurePartnerProfile(db, { userId: user.id, email: user.email, fullName: approved.full_name })
      const { data: created } = await db
        .from('affiliate_profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()
      profile = created
    }
  }

  if (!profile) return NextResponse.json({ profile: null })

  // The partner's `affiliates` row: partner codes in `coupons` point at it, and it
  // holds the rate. Every figure shown is worked out (lib/affiliate-balance.ts).
  const [{ data: affiliateRow, error: affiliateRowErr }, figuresOf] = await Promise.all([
    db.from('affiliates').select('id').eq('user_id', user.id).maybeSingle(),
    partnerFigures(db, [profile]),
  ])
  if (affiliateRowErr) console.warn('[partners/stats] affiliates read failed:', affiliateRowErr.message)

  const figures = figuresOf(profile)
  const { label: commissionLabel, nextTier } = partnerTier(figures.active_referral_count, figures.commission_rate)

  // Codes: the ones in `coupons` with this partner's affiliate_id. Those are
  // what the code box on /pricing, onboarding and settings accepts, and the
  // webhook credits the partner's real balance for them. The auto-generated
  // affiliate_promo_codes are not shown: the onboarding ones never existed in
  // Stripe, and none of them earned anything on a subscription.
  const { data: couponRows, error: couponErr } = affiliateRow
    ? await db
        .from('coupons')
        .select('id, code, discount_type, discount_value, current_redemptions')
        .eq('affiliate_id', affiliateRow.id)
        .eq('active', true)
    : { data: [], error: null }
  if (couponErr) console.warn('[partners/stats] coupons lookup failed:', couponErr.message)
  const promoCodes = (couponRows ?? []).map(c => ({
    id:              c.id,
    code:            c.code,
    discount_value:  Number(c.discount_value),
    duration_months: null,
    description:     COUPON_LENGTH[c.code]                  ? `${Number(c.discount_value)}% off ${COUPON_LENGTH[c.code]}`
                   : c.discount_type === 'percent'          ? `${Number(c.discount_value)}% off the first payment`
                   : c.discount_type === 'fixed'            ? `$${Number(c.discount_value)} off the first payment`
                   :                                          `${Number(c.discount_value)} extra trial days`,
    times_used:      c.current_redemptions ?? 0,
  }))

  // Conversions. Every payment a partner earns on is a row in
  // affiliate_conversions keyed by their profile id (lib/partner-commission.ts).
  // Referred sign-ups that haven't paid yet come from referral_conversions.
  const [{ data: codeConversions }, { data: linkConversions }] = await Promise.all([
    db.from('affiliate_conversions')
      .select('*')
      .eq('affiliate_id', profile.id)
      .order('converted_at', { ascending: false })
      .limit(50),
    db.from('referral_conversions')
      .select('id, status, total_earned, converted_at, lock_expires_at')
      .eq('affiliate_user_id', user.id)
      .order('converted_at', { ascending: false })
      .limit(50),
  ])
  const conversions = [
    ...(codeConversions ?? []).map(c => ({
      ...c,
      event_type: c.event_type ?? (c.conversion_type === 'credit_pack' ? 'credit pack' : 'payment'),
    })),
    // Paying referrals already appear above, one row per payment.
    ...(linkConversions ?? []).filter(r => !((r.total_earned ?? 0) > 0)).map(r => ({
      id:                  r.id,
      referred_user_email: null,
      event_type:          'sign-up',
      plan:                null,
      amount_cents:        0,
      commission_cents:    Math.round((r.total_earned ?? 0) * 100),
      status:              r.status,
      converted_at:        r.converted_at,
      hold_until:          r.lock_expires_at,
    })),
  ]
    .sort((a, b) => new Date(b.converted_at).getTime() - new Date(a.converted_at).getTime())
    .slice(0, 50)

  // Payouts
  const { data: payouts } = await db
    .from('affiliate_payouts')
    .select('*')
    .eq('affiliate_id', profile.id)
    .order('requested_at', { ascending: false })

  // Notifications
  const { data: notifications } = await db
    .from('affiliate_notifications')
    .select('*')
    .eq('affiliate_id', profile.id)
    .order('sent_at', { ascending: false })
    .limit(20)

  // ?ref=<referral code> is the link the app actually records (proxy.ts ->
  // sm_ref cookie -> referral_conversions at signup). This used to be
  // ?aff=<profile id>, which nothing reads, so no partner link ever counted.
  const referralLink = partnerReferralLink(await ensureReferralCode(db, user.id)) ?? `${appUrl}/partners/dashboard`

  return NextResponse.json({
    profile: { ...profile, ...figures },
    referral_link: referralLink,
    promo_codes: promoCodes,
    conversions,
    payouts: payouts ?? [],
    commission_label: commissionLabel,
    next_tier: nextTier,
    notifications: notifications ?? [],
  })
}

// ── DELETE — admin permanently remove an affiliate ───────────────────────

export async function DELETE(req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
  if (user.email !== adminEmail) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  const db = getAdminSupabase()

  // Delete related records first (in case no cascade)
  await db.from('affiliate_promo_codes').delete().eq('affiliate_id', id)
  await db.from('affiliate_conversions').delete().eq('affiliate_id', id)
  await db.from('affiliate_payouts').delete().eq('affiliate_id', id)
  await db.from('affiliate_notifications').delete().eq('affiliate_id', id)

  // Delete the profile itself
  const { error } = await db.from('affiliate_profiles').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}

// ── PATCH — admin update affiliate status ─────────────────────────────────

export async function PATCH(req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
  if (user.email !== adminEmail) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id, status, notes } = await req.json()
  if (!id || !status) return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

  const db = getAdminSupabase()
  const { error } = await db
    .from('affiliate_profiles')
    .update({ status, notes: notes || null, updated_at: new Date().toISOString() })
    .eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ success: true })
}

// ── Stripe coupon helper ──────────────────────────────────────────────────

async function createStripeCouponForCode(params: {
  code: string
  discount_value: number
  stripe_duration: 'once' | 'repeating' | 'forever'
  stripe_duration_months?: number
  description: string
  affiliate_id: string
}): Promise<{ coupon_id: string | null; promo_code_id: string | null }> {
  try {
    const coupon = await stripe.coupons.create({
      percent_off: params.discount_value,
      duration: params.stripe_duration,
      ...(params.stripe_duration === 'repeating' && params.stripe_duration_months
        ? { duration_in_months: params.stripe_duration_months }
        : {}),
      name: `${params.code} — ${params.description}`,
      metadata: { affiliate_id: params.affiliate_id, promo_code: params.code },
    })

    const promoCode = await stripe.promotionCodes.create({
      promotion: { type: 'coupon', coupon: coupon.id },
      code: params.code,
      max_redemptions: 1,
      metadata: { affiliate_id: params.affiliate_id },
    })

    return { coupon_id: coupon.id, promo_code_id: promoCode.id }
  } catch (err: any) {
    // Duplicate code in Stripe — try to find existing promotion code
    if (err?.code === 'resource_already_exists') {
      console.warn(`Stripe promo code already exists for ${params.code}, skipping Stripe creation`)
    } else {
      console.warn(`Stripe coupon creation failed for ${params.code}:`, err?.message)
    }
    return { coupon_id: null, promo_code_id: null }
  }
}

// ── POST — admin generate custom promo code ───────────────────────────────

export async function POST(req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
  if (user.email !== adminEmail) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()

  // ── Single custom promo code ──
  if (body.action === 'generate_promo') {
    const { affiliate_id, code, discount_value, duration_months } = body
    if (!affiliate_id || !code) return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

    const db = getAdminSupabase()
    const upperCode = (code as string).toUpperCase()
    const description = duration_months
      ? `${discount_value}% off for ${duration_months} months`
      : `${discount_value}% off`

    const { error } = await db.from('affiliate_promo_codes').insert({
      affiliate_id,
      code: upperCode,
      discount_type: 'percent',
      discount_value,
      duration_months,
      description,
    })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Create Stripe coupon + promo code (non-fatal if fails)
    const { coupon_id, promo_code_id } = await createStripeCouponForCode({
      code: upperCode,
      discount_value,
      stripe_duration: 'once',
      description,
      affiliate_id,
    })

    if (coupon_id) {
      // Store as "couponId|promoCodeId" so webhook can look up by promo_code_id
      const stripeValue = promo_code_id ? `${coupon_id}|${promo_code_id}` : coupon_id
      await db.from('affiliate_promo_codes')
        .update({ stripe_coupon_id: stripeValue })
        .eq('code', upperCode)
        .eq('affiliate_id', affiliate_id)
    }

    return NextResponse.json({ success: true })
  }

  // ── Bulk generate all 8 standard promo codes for an affiliate ──
  if (body.action === 'generate_all_promos') {
    const { affiliate_id, email_prefix } = body
    if (!affiliate_id || !email_prefix) {
      return NextResponse.json({ error: 'Missing affiliate_id or email_prefix' }, { status: 400 })
    }

    const BASE = (email_prefix as string).replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8)

    const standardCodes: Array<{
      code: string
      discount_value: number
      duration_months: number | null
      description: string
      stripe_duration: 'once' | 'repeating'
      stripe_duration_months?: number
    }> = [
      { code: `${BASE}1M`,  discount_value: 15, duration_months: 1,    description: '15% off for 1 month',           stripe_duration: 'repeating', stripe_duration_months: 1  },
      { code: `${BASE}3M`,  discount_value: 15, duration_months: 3,    description: '15% off for 3 months',          stripe_duration: 'repeating', stripe_duration_months: 3  },
      { code: `${BASE}6M`,  discount_value: 20, duration_months: 6,    description: '20% off for 6 months',          stripe_duration: 'repeating', stripe_duration_months: 6  },
      { code: `${BASE}1Y`,  discount_value: 25, duration_months: 12,   description: '25% off annual plan',           stripe_duration: 'once'      },
      { code: `${BASE}CR1`, discount_value: 10, duration_months: null, description: '10% off Starter/Popular credits', stripe_duration: 'once'    },
      { code: `${BASE}CR2`, discount_value: 15, duration_months: null, description: '15% off Pro/Max credits',       stripe_duration: 'once'      },
    ]

    const db = getAdminSupabase()
    const results: Array<{ code: string; success: boolean; error?: string }> = []

    for (const def of standardCodes) {
      // Insert into DB
      const { error: insertError } = await db.from('affiliate_promo_codes').insert({
        affiliate_id,
        code: def.code,
        code_template: def.code,
        discount_type: 'percent',
        discount_value: def.discount_value,
        duration_months: def.duration_months,
        description: def.description,
      })

      if (insertError) {
        // Already exists — not fatal, continue
        console.warn(`DB insert skipped for ${def.code}: ${insertError.message}`)
        results.push({ code: def.code, success: false, error: insertError.message })
        continue
      }

      // Create Stripe coupon + promotion code
      const { coupon_id, promo_code_id } = await createStripeCouponForCode({
        code: def.code,
        discount_value: def.discount_value,
        stripe_duration: def.stripe_duration,
        stripe_duration_months: def.stripe_duration_months,
        description: def.description,
        affiliate_id,
      })

      if (coupon_id) {
        // Store as "couponId|promoCodeId" so webhook can match by promo_code_id
        const stripeValue = promo_code_id ? `${coupon_id}|${promo_code_id}` : coupon_id
        await db.from('affiliate_promo_codes')
          .update({ stripe_coupon_id: stripeValue })
          .eq('code', def.code)
          .eq('affiliate_id', affiliate_id)
      }

      results.push({ code: def.code, success: true })
    }

    const created = results.filter(r => r.success).length
    const skipped = results.filter(r => !r.success).length
    return NextResponse.json({ success: true, created, skipped, results })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
