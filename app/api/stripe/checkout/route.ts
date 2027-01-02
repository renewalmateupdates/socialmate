export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { FINAL_SALE_CHECKOUT_TEXT, ALL_SALES_FINAL } from '@/lib/refund-policy'
import { recordCodeReferral } from '@/lib/partner-commission'
import { SUPPORT_EMAIL } from '@/lib/contact'
import { paidWithCode, schoolEmailProblem, worksAtCheckout } from '@/lib/coupon-redemption'
import { getSignedInUser } from '@/lib/mfa'
import { closeOpenCheckouts, soldAs, switchPage, whatTheyHave, whyNot, type Buyer } from '@/lib/one-plan'
import { isPassSubscription, PRO_PASS, PRO_PASS_CHECKOUT_TEXT } from '@/lib/pro-pass'
import { normalizePlan } from '@/lib/plan'
import { wrongPlanForCode } from '@/lib/promos'
import { STRIPE_PLAN_PRICE_IDS, SUBSCRIPTIONS_ON_SALE } from '@/lib/site-facts'

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

const PASS_OVERLAPS = 'You already have a paid plan, so a pass would only overlap it.'

export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { fromOnboarding, returnStep, workspaceId } = body
  // The one-month pass is the Pro Monthly price, marked so renewal is turned
  // off once it's paid (lib/pro-pass.ts). No codes on a pass.
  const isPass = body.pass === true
  const priceId: string = isPass ? (STRIPE_PLAN_PRICE_IDS.proMonthly) : body.priceId
  const coupon_code = isPass ? undefined : body.coupon_code
  if (!SUBSCRIPTIONS_ON_SALE.includes(priceId)) {
    return NextResponse.json({ error: 'That plan is not on sale.' }, { status: 400 })
  }

  if (isPass) {
    const { data: s, error: sErr } = await getSupabaseAdmin().from('user_settings').select('plan').eq('user_id', user.id).maybeSingle()
    if (sErr) console.warn('[Checkout] pass plan lookup failed:', sErr.message)
    if (normalizePlan((s?.plan as string) ?? null) !== 'free') {
      return NextResponse.json({ error: PASS_OVERLAPS }, { status: 400 })
    }
  }

  // workspaceId reaches Stripe metadata and the webhook later trusts it
  // outright to flip workspace-level entitlements (SOMA Autopilot/Full Send)
  // — verify the caller actually owns it before that happens, or any
  // authenticated user could pay for their own subscription and have it
  // activate on someone else's workspace.
  let verifiedWorkspaceId: string | undefined
  let somaSubscription: string | null = null
  if (workspaceId) {
    const db = getSupabaseAdmin()
    const { data: ws } = await db.from('workspaces').select('id, soma_addon_subscription_id').eq('id', workspaceId).eq('owner_id', user.id).maybeSingle()
    if (ws) { verifiedWorkspaceId = ws.id; somaSubscription = ws.soma_addon_subscription_id ?? null }
  }

  // Detect user's locale from cookie for Stripe checkout page translation
  const STRIPE_SUPPORTED: Record<string, string> = {
    en: 'en', es: 'es', de: 'de', fr: 'fr', pt: 'pt', ru: 'ru', zh: 'zh', ja: 'ja', ko: 'ko',
  }
  const rawLocale = cookieStore.get('sm_locale')?.value ?? 'en'
  const stripeLocale = (STRIPE_SUPPORTED[rawLocale] ?? 'auto') as 'auto' | 'en' | 'es' | 'de' | 'fr' | 'pt' | 'ru' | 'zh' | 'ja' | 'ko'

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'

  const successUrl = isPass
    ? `${appUrl}/dashboard?upgraded=true&pass_session={CHECKOUT_SESSION_ID}`
    : fromOnboarding
      ? `${appUrl}/onboarding?upgraded=true&step=${returnStep ?? 3}`
      : `${appUrl}/dashboard?upgraded=true`

  // ── Coupon validation ────────────────────────────────────────────────────
  let couponRecord: {
    id: string
    code: string
    affiliate_id: string | null
    discount_type: string
    discount_value: number
    stripe_promo_id: string | null
  } | null = null

  // A redemption row is written below when the session is created, before
  // anyone pays. One already there from a checkout they backed out of is
  // reused, not added again (lib/coupon-redemption.ts).
  let alreadyRecorded = false

  if (coupon_code) {
    const db = getSupabaseAdmin()
    const { data: found, error: findError } = await db
      .from('coupons')
      .select('id, code, affiliate_id, discount_type, discount_value, max_redemptions, current_redemptions, expires_at, active, stripe_promo_id')
      .ilike('code', (coupon_code as string).trim())
      .maybeSingle()
    if (findError) console.warn('[Checkout] coupon lookup failed:', findError.message)

    if (!found || !found.active) {
      return NextResponse.json({ error: 'Invalid or inactive coupon code' }, { status: 400 })
    }
    if (found.expires_at && new Date(found.expires_at) < new Date()) {
      return NextResponse.json({ error: 'Coupon code has expired' }, { status: 400 })
    }
    if (found.max_redemptions != null && found.current_redemptions >= found.max_redemptions) {
      return NextResponse.json({ error: 'Coupon has reached its redemption limit' }, { status: 400 })
    }
    // A percent or fixed code with no Stripe promotion code would reach
    // Stripe with no discount and charge the full price.
    if (!worksAtCheckout(found)) {
      return NextResponse.json({ error: `This code isn't set up at checkout yet. Email ${SUPPORT_EMAIL} and we'll sort it out.` }, { status: 400 })
    }
    // Stripe refuses a partner's code on any other plan, with an error nobody can act on.
    const wrongPlan = wrongPlanForCode(found.code, priceId, STRIPE_PLAN_PRICE_IDS.proMonthly)
    if (wrongPlan) return NextResponse.json({ error: wrongPlan }, { status: 400 })
    // STUDENT25 needs a school email on the account. The code box checks this
    // too, but a request can skip the box, so checkout checks again.
    const school = schoolEmailProblem(found.code, user.email)
    if (school) return NextResponse.json({ error: school }, { status: 400 })
    // Prevent double redemption per user: only a finished checkout counts.
    const { data: prior, error: priorError } = await db
      .from('coupon_redemptions')
      .select('id')
      .eq('coupon_id', found.id)
      .eq('user_id', user.id)
      .limit(1)
    if (priorError) console.warn('[Checkout] redemption lookup failed:', priorError.message)
    alreadyRecorded = Boolean(prior?.length)
    if (alreadyRecorded && await paidWithCode(stripe, user.email, found.code)) {
      return NextResponse.json({ error: 'You have already used this coupon' }, { status: 400 })
    }

    couponRecord = found
  }

  // ── One plan at a time (lib/one-plan.ts) ─────────────────────────────────
  const { data: mine, error: mineError } = await getSupabaseAdmin()
    .from('user_settings')
    .select('stripe_customer_id, stripe_subscription_id, hermes_subscription_id')
    .eq('user_id', user.id)
    .maybeSingle()
  if (mineError) console.warn('[Checkout] billing ids not read, asking Stripe by email:', mineError.message)
  const buyer: Buyer = {
    userId: user.id,
    email: user.email,
    customerId: mine?.stripe_customer_id,
    subscriptionId: { plan: mine?.stripe_subscription_id, hermes: mine?.hermes_subscription_id, soma: somaSubscription }[soldAs(priceId)!.kind],
    workspaceId: verifiedWorkspaceId,
  }
  let customer: string | null
  try {
    await closeOpenCheckouts(stripe, buyer, priceId)
    const theirs = await whatTheyHave(stripe, buyer, priceId)
    customer = theirs.customer
    if (theirs.held && isPass) return NextResponse.json({ error: PASS_OVERLAPS }, { status: 400 })
    // A pass never renews, so someone on one can start a plan whenever they like.
    if (theirs.held && !isPassSubscription(theirs.held)) {
      const url = await switchPage(stripe, theirs.held, priceId, `${appUrl}/settings?tab=Plan`, couponRecord?.stripe_promo_id)
      return url ? NextResponse.json({ url }) : NextResponse.json(whyNot(theirs.held, priceId), { status: 409 })
    }
  } catch (err) {
    console.error('[Checkout] could not check what they already have:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "We couldn't check the plan you have now, so nothing was charged. Please try again in a minute." }, { status: 503 })
  }

  // ── Build Stripe session params ──────────────────────────────────────────
  const metadata: Record<string, string> = {
    user_id: user.id,
    ...(isPass ? { [PRO_PASS.metaKey]: PRO_PASS.metaValue } : {}),
    ...(verifiedWorkspaceId ? { workspace_id: verifiedWorkspaceId } : {}),
    ...(couponRecord ? {
      coupon_code:  couponRecord.code,
      affiliate_id: couponRecord.affiliate_id ?? '',
    } : {}),
  }

  // trial_extension: set trial days instead of a discount object
  const trialDays = couponRecord?.discount_type === 'trial_extension'
    ? Math.round(Number(couponRecord.discount_value))
    : undefined

  // percent/fixed: apply via Stripe promotion code (mutually exclusive with allow_promotion_codes)
  const discounts = couponRecord?.stripe_promo_id && couponRecord.discount_type !== 'trial_extension'
    ? [{ promotion_code: couponRecord.stripe_promo_id }]
    : undefined

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    payment_method_types: ['card'],
    // The record their other purchases are on, so the billing page shows all of them.
    ...(customer ? { customer, customer_update: { address: 'auto' as const, name: 'auto' as const } } : { customer_email: user.email }),
    line_items: [{ price: priceId, quantity: 1 }],
    locale: stripeLocale,
    metadata,
    automatic_tax: { enabled: true },
    // allow_promotion_codes only when no coupon applied (can't combine with discounts[])
    ...(discounts ? { discounts } : isPass ? {} : { allow_promotion_codes: true }),
    // Checkout Session metadata does not carry over to the Subscription object
    // Stripe creates from it — copying it into subscription_data.metadata too
    // means customer.subscription.updated/deleted (which only ever see the
    // Subscription, never the originating session) can still resolve user_id/
    // workspace_id instead of relying solely on price-id matching.
    subscription_data: {
      metadata,
      ...(trialDays ? { trial_period_days: trialDays } : {}),
    },
    custom_text: isPass
      ? { submit: { message: `${PRO_PASS_CHECKOUT_TEXT} ${ALL_SALES_FINAL}` } }
      : FINAL_SALE_CHECKOUT_TEXT,
    success_url: successUrl,
    cancel_url: fromOnboarding ? `${appUrl}/onboarding?step=2` : `${appUrl}/pricing`,
  })

  // ── Record redemption + increment counter (once per person) ─────────────
  if (couponRecord) {
    const db = getSupabaseAdmin()
    if (!alreadyRecorded) {
      try {
        const [inserted, counted] = await Promise.all([
          db.from('coupon_redemptions').insert({
            coupon_id:         couponRecord.id,
            user_id:           user.id,
            stripe_customer_id: user.email ?? null,  // customer_id not yet known pre-checkout
          }),
          db.rpc('increment_coupon_redemptions', { coupon_id: couponRecord.id }),
        ])
        if (inserted.error) console.warn('[Checkout] redemption insert failed:', inserted.error.message)
        if (counted.error) console.warn('[Checkout] redemption count failed:', counted.error.message)
      } catch (err) {
        console.error('[Checkout] Coupon redemption record error:', err)
      }
    }

    // A partner's code makes this buyer their referral, so the partner earns
    // on every invoice the same way their link does (lib/partner-commission.ts).
    // It used to pay once, on the first payment.
    if (couponRecord.affiliate_id) {
      await recordCodeReferral(db, {
        buyerUserId: user.id,
        affiliateId: couponRecord.affiliate_id,
        code:        couponRecord.code,
      }).catch(err => console.error('[Checkout] Code referral record error:', err))
    }
  }

  return NextResponse.json({ url: session.url })
}
