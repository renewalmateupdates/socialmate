export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { normalizePlan } from '@/lib/plan'
import { stripe } from '@/lib/stripe'
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { Resend } from 'resend'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { revalidatePath } from 'next/cache'
import { creditPartnerCommission, invoiceCommissionBase } from '@/lib/partner-commission'
import { partnerRate } from '@/lib/partner-rate'
import { TIKTOK_PACK_TYPE, packVideosFromMetadata } from '@/lib/tiktok-pack'

// Aug 2026 pricing: Pro $5 -> $8, Agency $20 -> $29, annual moved to two months
// free. New prices were created against the same Stripe products, so reporting
// stays continuous.
//
// The old IDs stay mapped on purpose. This table is what turns a Stripe event
// back into a plan, and it has to keep answering for any subscription that
// exists at the old price — a checkout opened before the deploy, a legacy
// subscription, a manually created one. Dropping a row here would silently
// leave a paying customer on the free tier, so old IDs are retired from the
// checkout side only (pricing/onboarding/settings/sidebar) and never from here.
const STRIPE_PRO_PRICE_ID               = 'price_1U3jSI7OMwDowUuUm0oMEpiT'
const STRIPE_AGENCY_PRICE_ID            = 'price_1U3jSJ7OMwDowUuUjK3igDLr'
const STRIPE_PRO_ANNUAL_PRICE_ID        = 'price_1U3jSJ7OMwDowUuUO3utSP0R'
const STRIPE_AGENCY_ANNUAL_PRICE_ID     = 'price_1U3jSJ7OMwDowUuUTMLaC9Fu'

const STRIPE_PRO_PRICE_ID_LEGACY           = 'price_1T9S2v7OMwDowUuULHznqUD5'
const STRIPE_AGENCY_PRICE_ID_LEGACY        = 'price_1TFMHp7OMwDowUuUgeLAeJNY'
const STRIPE_PRO_ANNUAL_PRICE_ID_LEGACY    = 'price_1TFMHx7OMwDowUuUl9PqWxMs'
const STRIPE_AGENCY_ANNUAL_PRICE_ID_LEGACY = 'price_1TFMI07OMwDowUuUoHfKJEpo'

const STRIPE_WHITE_LABEL_BASIC_PRICE_ID = 'price_1TFMHt7OMwDowUuU56Fzw4fE'
const STRIPE_WHITE_LABEL_PRO_PRICE_ID   = 'price_1TFMIG7OMwDowUuUcjNNGB0Q'

// HERMES add-on — live Stripe Prices, created Sept 10, 2026 (Starter $12/mo,
// Pro $25/mo per app/hermes/page.tsx).
const STRIPE_HERMES_STARTER_PRICE_ID = 'price_1UEHaA7OMwDowUuUJ2OA4jic'
const STRIPE_HERMES_PRO_PRICE_ID     = 'price_1UEHcB7OMwDowUuUFwqE1Hk6'

// SOMA Autopilot/Full Send — real checkout has existed since PR #445 (app/soma/dashboard/page.tsx)
// but nothing here ever recognized either price, so no purchase of either has
// ever actually flipped workspaces.soma_autopilot_enabled / soma_full_send_enabled.
// The only reason either has worked for anyone is Joshua setting the flag by
// hand in SQL. Fixed the same way HERMES was: workspace-scoped, tracked by its
// own subscription id column so it never collides with the base plan.
const STRIPE_SOMA_AUTOPILOT_PRICE_ID  = 'price_1TP8rU7OMwDowUuUYLBNAVux'
const STRIPE_SOMA_FULL_SEND_PRICE_ID  = 'price_1TPlGE7OMwDowUuUWS0QUnLw'

// Every SocialMate subscription a partner earns on: the plans (current and
// legacy, monthly and annual) and the add-ons. Not creator fan subscriptions,
// which run through Stripe on the creator's behalf, and not Enki.
const COMMISSIONABLE_PRICE_IDS = new Set([
  STRIPE_PRO_PRICE_ID, STRIPE_AGENCY_PRICE_ID,
  STRIPE_PRO_ANNUAL_PRICE_ID, STRIPE_AGENCY_ANNUAL_PRICE_ID,
  STRIPE_PRO_PRICE_ID_LEGACY, STRIPE_AGENCY_PRICE_ID_LEGACY,
  STRIPE_PRO_ANNUAL_PRICE_ID_LEGACY, STRIPE_AGENCY_ANNUAL_PRICE_ID_LEGACY,
  STRIPE_WHITE_LABEL_BASIC_PRICE_ID, STRIPE_WHITE_LABEL_PRO_PRICE_ID,
  STRIPE_HERMES_STARTER_PRICE_ID, STRIPE_HERMES_PRO_PRICE_ID,
  STRIPE_SOMA_AUTOPILOT_PRICE_ID, STRIPE_SOMA_FULL_SEND_PRICE_ID,
])

const CREDIT_PACK_PRICES: Record<string, number> = {
  'price_1TFMI47OMwDowUuUhTrbe3oq': 100,
  'price_1TFMI77OMwDowUuU0wDZWcCL': 300,
  'price_1TFMIA7OMwDowUuUwI3SEGCR': 750,
  'price_1TFMID7OMwDowUuU2sQgbIx9': 2000,
}

const PLAN_PRICES = new Set([
  STRIPE_PRO_PRICE_ID,
  STRIPE_AGENCY_PRICE_ID,
  STRIPE_PRO_ANNUAL_PRICE_ID,
  STRIPE_AGENCY_ANNUAL_PRICE_ID,
  STRIPE_PRO_PRICE_ID_LEGACY,
  STRIPE_AGENCY_PRICE_ID_LEGACY,
  STRIPE_PRO_ANNUAL_PRICE_ID_LEGACY,
  STRIPE_AGENCY_ANNUAL_PRICE_ID_LEGACY,
])

const PRICE_TO_PLAN: Record<string, string> = {
  [STRIPE_PRO_PRICE_ID]:                  'pro',
  [STRIPE_AGENCY_PRICE_ID]:               'agency',
  [STRIPE_PRO_ANNUAL_PRICE_ID]:           'pro',
  [STRIPE_AGENCY_ANNUAL_PRICE_ID]:        'agency',
  [STRIPE_PRO_PRICE_ID_LEGACY]:           'pro',
  [STRIPE_AGENCY_PRICE_ID_LEGACY]:        'agency',
  [STRIPE_PRO_ANNUAL_PRICE_ID_LEGACY]:    'pro',
  [STRIPE_AGENCY_ANNUAL_PRICE_ID_LEGACY]: 'agency',
}

// ── Enki price IDs ────────────────────────────────────────────────────────────
const ENKI_COMMANDER_MONTHLY = 'price_1TMthL7OMwDowUuUndSIejcJ'
const ENKI_COMMANDER_ANNUAL  = 'price_1TMthy7OMwDowUuURnoHc2Qq'
const ENKI_EMPEROR_MONTHLY   = 'price_1TMtiN7OMwDowUuUU5rzK88L'
const ENKI_EMPEROR_ANNUAL    = 'price_1TMtis7OMwDowUuUpQ2hZamc'
const ENKI_CLOUD_RUNNER      = 'price_1TMtkc7OMwDowUuU8aepieuq'

const ENKI_TIER_PRICES = new Set([
  ENKI_COMMANDER_MONTHLY,
  ENKI_COMMANDER_ANNUAL,
  ENKI_EMPEROR_MONTHLY,
  ENKI_EMPEROR_ANNUAL,
])

const ENKI_PRICE_TO_TIER: Record<string, string> = {
  [ENKI_COMMANDER_MONTHLY]: 'commander',
  [ENKI_COMMANDER_ANNUAL]:  'commander',
  [ENKI_EMPEROR_MONTHLY]:   'emperor',
  [ENKI_EMPEROR_ANNUAL]:    'emperor',
}

function resolveEnkiSubscription(subscription: Stripe.Subscription): {
  tier: string | null
  isCloudRunner: boolean
} {
  let tier: string | null = null
  let isCloudRunner = false
  for (const item of subscription.items.data) {
    const pid = item.price.id
    if (ENKI_TIER_PRICES.has(pid)) tier = ENKI_PRICE_TO_TIER[pid]
    if (pid === ENKI_CLOUD_RUNNER)  isCloudRunner = true
  }
  return { tier, isCloudRunner }
}

const PLAN_CREDITS: Record<string, number> = {
  free:   50,
  pro:    500,
  agency: 2000,
}

// Stacking credit model: every 5 paying referrals = +100 bonus credits
const REFERRAL_CREDITS_PER_TIER = 100
const REFERRAL_TIER_SIZE        = 5

function safeDate(ts: number | null | undefined): string | null {
  if (!ts) return null
  try { return new Date(ts * 1000).toISOString() } catch { return null }
}

function resolveSubscription(subscription: Stripe.Subscription): {
  plan: string | null
  whiteLabelActive: boolean
  whiteLabelTier: string | null
  isWhiteLabelOnly: boolean
  hermesActive: boolean
  hermesTier: string | null
  somaAddon: 'autopilot' | 'full_send' | null
} {
  let plan: string | null = null
  let whiteLabelActive = false
  let whiteLabelTier: string | null = null
  let hermesActive = false
  let hermesTier: string | null = null
  let somaAddon: 'autopilot' | 'full_send' | null = null

  for (const item of subscription.items.data) {
    const priceId = item.price.id
    if (PLAN_PRICES.has(priceId)) plan = PRICE_TO_PLAN[priceId]
    if (priceId === STRIPE_WHITE_LABEL_BASIC_PRICE_ID) { whiteLabelActive = true; whiteLabelTier = 'basic' }
    if (priceId === STRIPE_WHITE_LABEL_PRO_PRICE_ID)   { whiteLabelActive = true; whiteLabelTier = 'pro'   }
    if (priceId === STRIPE_HERMES_STARTER_PRICE_ID)    { hermesActive = true; hermesTier = 'starter' }
    if (priceId === STRIPE_HERMES_PRO_PRICE_ID)        { hermesActive = true; hermesTier = 'pro'     }
    if (priceId === STRIPE_SOMA_AUTOPILOT_PRICE_ID)    { somaAddon = 'autopilot' }
    if (priceId === STRIPE_SOMA_FULL_SEND_PRICE_ID)    { somaAddon = 'full_send' }
  }

  return { plan, whiteLabelActive, whiteLabelTier, isWhiteLabelOnly: plan === null && whiteLabelActive, hermesActive, hermesTier, somaAddon }
}

function getSupabase() {
  return createClient<any>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// Compute credits to set when plan changes — preserve purchased/banked credits on upgrade
function resolveCreditsOnPlanChange(
  currentPlan: string | null,
  newPlan: string,
  currentCredits: number
): number {
  // These arrive as billing SKUs ('pro_annual'), the tables and the comparisons
  // below are keyed by tier. Normalise before either is used.
  const from = normalizePlan(currentPlan)
  const to   = normalizePlan(newPlan)
  const newPlanCredits = PLAN_CREDITS[to] ?? 50
  const isUpgrade = (
    (from === 'free' && (to === 'pro' || to === 'agency')) ||
    (from === 'pro'  && to === 'agency')
  )
  // On upgrade: keep whatever is higher (banked credits vs new plan amount)
  // On downgrade/same: use new plan amount (can't keep agency credits on free)
  return isUpgrade ? Math.max(currentCredits, newPlanCredits) : newPlanCredits
}

// Keep workspaces.plan in step with user_settings.plan.
//
// Every plan-gated feature that is NOT credits or post count reads
// workspaces.plan: the connected-account cap, the X quota, all eight agents,
// Smart Queue, SOMA, Creator monetization. Nothing ever wrote it. On
// 2026-08-29 it was NULL for 83 of 86 rows, so the first paying subscriber
// bought Pro Annual and then hit the FREE tier's one-account-per-platform cap
// four times within the hour, because the cap read a column the webhook had
// never touched.
//
// Applied to every workspace the user owns, personal and client alike: an
// Agency plan is what pays for its client workspaces, so they inherit it.
//
// Non-fatal on purpose. If this write fails the subscription is still recorded
// in user_settings, and lib/plan.ts resolveWorkspacePlan() falls back to it.
// Losing the plan entirely because a secondary write failed would be worse
// than the drift this fixes.
async function syncWorkspacePlan(
  supabase: ReturnType<typeof getSupabase>,
  userId: string | null | undefined,
  plan: string,
) {
  if (!userId) return
  const { error } = await supabase
    .from('workspaces')
    .update({ plan })
    .eq('owner_id', userId)
  if (error) {
    console.error(`[plan-sync] workspaces.plan -> ${plan} failed for ${userId}:`, error.message)
  } else {
    console.log(`[plan-sync] workspaces.plan -> ${plan} for ${userId}`)
  }
}

async function processReferralCredits(
  supabase: ReturnType<typeof getSupabase>,
  referredUserId: string,
  plan: string,
  isNewSubscription: boolean
) {
  if (!isNewSubscription) return
  try {
    const { data: conversion } = await supabase
      .from('referral_conversions')
      .select('affiliate_user_id')
      .eq('referred_user_id', referredUserId)
      .single()
    if (!conversion) return

    // Count paying referrals for this affiliate (including this new one)
    const { data: allConversions } = await supabase
      .from('referral_conversions')
      .select('status')
      .eq('affiliate_user_id', conversion.affiliate_user_id)

    // 'locked' is a paying referral still inside the 60-day hold. Leaving it
    // out meant a referral who paid in their first 60 days (nearly all of
    // them) was never counted, so no referrer ever reached a tier.
    const payingCount = (allConversions || []).filter(
      (r: any) => r.status === 'locked' || r.status === 'eligible' || r.status === 'paid'
    ).length

    // Stacking model: award 100 credits at each multiple of 5 paying referrals
    // previousPayingCount was payingCount - 1 (before this referral was counted)
    const prevCount = payingCount - 1
    const crossedTier = (
      Math.floor(payingCount / REFERRAL_TIER_SIZE) > Math.floor(prevCount / REFERRAL_TIER_SIZE)
    )

    if (crossedTier) {
      const { data: referrerSettings } = await supabase
        .from('user_settings')
        .select('ai_credits_remaining, earned_credits')
        .eq('user_id', conversion.affiliate_user_id)
        .single()
      if (referrerSettings) {
        await supabase
          .from('user_settings')
          .update({
            ai_credits_remaining: (referrerSettings.ai_credits_remaining ?? 0) + REFERRAL_CREDITS_PER_TIER,
            earned_credits: (referrerSettings.earned_credits ?? 0) + REFERRAL_CREDITS_PER_TIER,
          })
          .eq('user_id', conversion.affiliate_user_id)

        // Notify referrer about earned credits (non-fatal)
        try {
          await supabase.from('notifications').insert({
            user_id: conversion.affiliate_user_id,
            type: 'referral_credited',
            title: '🎉 Referral reward earned!',
            message: `You've reached ${payingCount} paying referrals. ${REFERRAL_CREDITS_PER_TIER} bonus credits added to your account.`,
            is_read: false,
            data: { href: '/settings?tab=referrals' },
          })
        } catch (notifErr) {
          console.warn('[Referral] Notification insert failed (non-fatal):', notifErr)
        }
      }
    }

    // Custom domain unlock at 3+ paying referrals
    if (payingCount >= 3) {
      await supabase
        .from('user_settings')
        .update({ custom_domain_unlocked: true })
        .eq('user_id', conversion.affiliate_user_id)
    }
  } catch (err) {
    console.error('Referral credit award error:', err)
  }
}

async function handleAffiliateChurn(
  supabase: ReturnType<typeof getSupabase>,
  referredUserId: string
) {
  try {
    const { data: conversion } = await supabase
      .from('referral_conversions')
      .select('affiliate_user_id')
      .eq('referred_user_id', referredUserId)
      .single()
    if (!conversion) return

    const { data: affiliate } = await supabase
      .from('affiliates')
      .select('active_referral_count, commission_rate')
      .eq('user_id', conversion.affiliate_user_id)
      .single()
    if (!affiliate) return

    const newCount = Math.max(0, (affiliate.active_referral_count ?? 1) - 1)
    // A churned referral lowers the count, never a 40% rate already earned.
    const newRate  = partnerRate(newCount, affiliate.commission_rate)

    await supabase
      .from('affiliates')
      .update({ active_referral_count: newCount, commission_rate: newRate })
      .eq('user_id', conversion.affiliate_user_id)

    await supabase
      .from('referral_conversions')
      .update({ status: 'pending' })
      .eq('referred_user_id', referredUserId)
  } catch (err) {
    console.error('Affiliate churn handler error:', err)
  }
}

// The subscription an invoice belongs to, in either payload shape: `subscription`
// (API 2024-06-20, which lib/stripe.ts pins) or `parent.subscription_details`
// (newer versions, if the webhook endpoint is set to one).
function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const inv = invoice as any
  const sub = inv.subscription ?? inv.parent?.subscription_details?.subscription ?? null
  return typeof sub === 'string' ? sub : sub?.id ?? null
}

// One paid invoice: the partner who referred this customer earns 30% (40% at
// 100+ active referrals) of what was paid, excluding tax. Covers the first
// payment, renewals monthly or annual, upgrades and the add-ons.
async function creditInvoiceCommission(
  supabase: ReturnType<typeof getSupabase>,
  invoice: Stripe.Invoice,
  subscriptionId: string,
) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId)
  const priceIds = subscription.items.data.map(i => i.price?.id).filter(Boolean) as string[]
  if (!priceIds.some(id => COMMISSIONABLE_PRICE_IDS.has(id))) return

  // /api/stripe/checkout copies user_id into the subscription's metadata. White
  // label attaches to the user's existing customer instead.
  let userId: string | null = subscription.metadata?.user_id || null
  if (!userId) {
    const { data } = await supabase.from('user_settings').select('user_id').eq('stripe_subscription_id', subscriptionId).maybeSingle()
    userId = data?.user_id ?? null
  }
  if (!userId && typeof invoice.customer === 'string') {
    const { data } = await supabase.from('user_settings').select('user_id').eq('stripe_customer_id', invoice.customer).maybeSingle()
    userId = data?.user_id ?? null
  }
  if (!userId) {
    console.warn('[commission] no user for invoice', invoice.id)
    return
  }

  const result = await creditPartnerCommission(supabase, {
    buyerUserId: userId,
    amountCents: invoiceCommissionBase(invoice as any),
    sourceId:    invoice.id!,
    kind:        'subscription',
  })

  // Referral credits for the referrer (partner or ordinary user), once, on the
  // referral's first subscription payment.
  if (result.becamePaying) await processReferralCredits(supabase, userId, '', true)
}

// ── Regenerate a single-use promo code after it's been redeemed ─────────────
async function regenerateAffiliatePromoCode(
  supabase: ReturnType<typeof getSupabase>,
  promoRecord: { id: string; code: string; stripe_coupon_id: string; code_template?: string | null }
) {
  try {
    const couponId = promoRecord.stripe_coupon_id?.split('|')[0]
    if (!couponId) return

    // Use original template to build new code, or derive from current code
    const template = promoRecord.code_template || promoRecord.code
    // Strip any trailing 2-char suffix from previous regenerations (e.g. "GILGAMES3MAB" → "GILGAMES3M")
    const base = template.length > 2 ? template : template
    const suffix = Math.random().toString(36).slice(2, 4).toUpperCase()
    const newCode = `${base}${suffix}`

    const newPromo = await stripe.promotionCodes.create({
      promotion: { type: 'coupon', coupon: couponId },
      code: newCode,
      max_redemptions: 1,
      metadata: { regenerated_from: promoRecord.code },
    } as any)

    await supabase.from('affiliate_promo_codes')
      .update({
        code:             newCode,
        stripe_coupon_id: `${couponId}|${newPromo.id}`,
        times_used:       0,
      })
      .eq('id', promoRecord.id)
  } catch (err) {
    console.warn('Promo code regeneration failed (non-fatal):', err)
  }
}

export async function POST(req: NextRequest) {
  const supabase = getSupabase()
  const body     = await req.text()
  const sig      = req.headers.get('stripe-signature')!

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch {
    return NextResponse.json({ error: 'Webhook signature failed' }, { status: 400 })
  }

  // ── CHECKOUT COMPLETED ──────────────────────────────────────────────────────
  if (event.type === 'checkout.session.completed') {
    const session  = event.data.object as Stripe.Checkout.Session
    const userId   = session.metadata?.user_id
    const type     = session.metadata?.type
    const priceId  = session.metadata?.price_id

    // ── Studio Stax listing payment ──
    if (session.metadata?.studio_stax === 'true') {
      const { listing_id, billing_type, slot_quarter, slot_start, slot_end, token, studio_stax_renew, slot_id } = session.metadata
      const paymentIntentId = session.payment_intent as string
      const isRenewal = studio_stax_renew === 'true'

      if (listing_id) {
        // Fetch listing for email
        const { data: listing } = await supabase
          .from('curated_listings')
          .select('id, name, tagline, applicant_name, applicant_email')
          .eq('id', listing_id)
          .single()

        const now      = new Date()
        const newStart = slot_start ?? now.toISOString()
        const newEnd   = slot_end   ?? new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString()

        if (isRenewal && slot_id) {
          // Renewal: expire the old slot, insert a new one carrying over original amount
          const originalMeta = session.metadata?.original_amount
          const originalCents = originalMeta ? parseInt(originalMeta) : (session.amount_total ?? 0)

          await supabase.from('studio_stax_slots').update({ status: 'expired' }).eq('id', slot_id)
          await supabase.from('studio_stax_slots').insert({
            listing_id,
            buyer_email:        listing?.applicant_email ?? session.customer_email,
            buyer_name:         listing?.applicant_name ?? '',
            billing_type:       'annual',
            slot_quarter:       slot_quarter ?? String(now.getUTCFullYear()),
            amount_paid_cents:  originalCents, // preserve original amount for future renewal pricing
            stripe_payment_id:  paymentIntentId,
            status:             'active',
            starts_at:          newStart,
            expires_at:         newEnd,
            renewal_token:      null,
            renewal_token_expires: null,
          })
        } else {
        // Insert slot
        await supabase.from('studio_stax_slots').insert({
          listing_id,
          buyer_email:        listing?.applicant_email ?? session.customer_email,
          buyer_name:         listing?.applicant_name ?? '',
          billing_type:       billing_type ?? 'annual',
          slot_quarter:       slot_quarter ?? String(now.getUTCFullYear()),
          amount_paid_cents:  session.amount_total ?? 0,
          stripe_payment_id:  paymentIntentId,
          status:             'active',
          starts_at:          newStart,
          expires_at:         newEnd,
        })
        }

        // Update listing — mark live (idempotent; already live on renewal)
        const { error: liveErr } = await supabase
          .from('curated_listings')
          .update({
            status:                   'live',
            checkout_token:           null,
            checkout_token_expires:   null,
            stripe_payment_intent_id: paymentIntentId,
          })
          .eq('id', listing_id)
        if (liveErr) console.error('[StaxWebhook] marking the listing live failed:', listing_id, liveErr.message)

        // The directory is cached (revalidate = 60 in app/studio-stax/page.tsx).
        // Refresh it now, so the link in the email below shows the new listing
        // the first time it is opened. Never allowed to fail the webhook.
        try {
          revalidatePath('/studio-stax')
        } catch (e) {
          console.warn('[StaxWebhook] refreshing /studio-stax failed:', e)
        }

        // Send confirmation/renewal email
        if (listing?.applicant_email) {
          try {
            const resend   = new Resend(process.env.RESEND_API_KEY)
            const appUrl   = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
            const listingUrl = `${appUrl}/studio-stax`
            // Renewal = 20% off what they paid. $100 founder → $80. $150 standard → $120.
            const paidCents    = session.amount_total ?? 0
            const renewalPrice = Math.round(paidCents * 0.80 / 100)
            // logIfRejected: Resend reports a refused send in its return value
            // without throwing, so the catch below never saw one (Nov 20, 2026).
            await logIfRejected('stripe webhook: Studio Stax confirmation', resend.emails.send({
              from:    'SocialMate <hello@socialmate.studio>',
              replyTo: REPLY_TO,
              to:      listing.applicant_email,
              subject: isRenewal ? `✅ ${listing.name} renewed in Studio Stax` : `🎉 ${listing.name} is now live in Studio Stax`,
              html: `<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <div style="background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
      <div style="background:#111;padding:24px 32px;text-align:center;">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#9ca3af;">Studio Stax</p>
        <h1 style="margin:6px 0 0;font-size:22px;font-weight:800;color:#fff;">You're live 🎉</h1>
      </div>
      <div style="padding:32px;">
        <p style="margin:0 0 16px;font-size:14px;color:#374151;">Hey ${listing.applicant_name},</p>
        <p style="margin:0 0 16px;font-size:14px;color:#6b7280;line-height:1.6;">
          Payment confirmed — <strong>${listing.name}</strong> is now live in Studio Stax.
          Donate to SM-Give to climb the rankings (the more you give, the higher you appear in the directory).
        </p>

        <a href="${listingUrl}" style="display:block;text-align:center;background:#111;color:#fff;font-weight:700;font-size:14px;padding:14px 24px;border-radius:12px;text-decoration:none;margin-bottom:12px;">
          View your listing in Studio Stax →
        </a>
        <a href="${appUrl}/studio-stax/portal" style="display:block;text-align:center;background:#f9fafb;color:#111;font-weight:700;font-size:14px;padding:14px 24px;border-radius:12px;text-decoration:none;border:1px solid #e5e7eb;margin-bottom:24px;">
          Manage listing &amp; view analytics →
        </a>

        <div style="background:#f9fafb;border-radius:12px;padding:16px 20px;margin-bottom:24px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#9ca3af;">What's next</p>
          <ul style="margin:0;padding-left:16px;font-size:13px;color:#374151;line-height:1.8;">
            <li>Donate to SM-Give to climb the rankings</li>
            <li>You'll get renewal reminders at 30, 14, and 7 days before expiry</li>
            <li>Renewal locks in at $${renewalPrice}/year</li>
            <li>Blog feature article written at 3 months and every 3 months you stay active</li>
          </ul>
        </div>

        <div style="border:1px solid #e5e7eb;border-radius:12px;padding:16px 20px;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#9ca3af;">From the SocialMate family</p>
          <p style="margin:0 0 10px;font-size:13px;font-weight:700;color:#111;">Track every recurring expense free with RenewalMate</p>
          <p style="margin:0 0 12px;font-size:12px;color:#6b7280;line-height:1.5;">
            Keep tabs on your Studio Stax subscription — and all your other tools — with RenewalMate. Always free to start.
          </p>
          <a href="https://renewalmate.com" style="font-size:12px;font-weight:700;color:#f59e0b;text-decoration:none;">renewalmate.com →</a>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`,
            }))
          } catch (emailErr) {
            console.error('[StaxWebhook] Confirmation email failed:', emailErr)
          }
        }
      }

      return NextResponse.json({ received: true })
    }

    // ── Credit pack — one-time payment ──
    if (type === 'credit_pack' && priceId && userId) {
      const creditsToAdd = CREDIT_PACK_PRICES[priceId]
      if (!creditsToAdd) return NextResponse.json({ received: true })

      // Idempotency: use payment_intent ID to prevent double-processing
      const paymentIntentId = session.payment_intent as string
      if (paymentIntentId) {
        const { data: existing } = await supabase
          .from('processed_events')
          .select('id')
          .eq('event_id', paymentIntentId)
          .maybeSingle()

        if (existing) {
          console.log('Credit pack already processed:', paymentIntentId)
          return NextResponse.json({ received: true })
        }

        // Mark as processed before adding credits
        await supabase
          .from('processed_events')
          .insert({ event_id: paymentIntentId, type: 'credit_pack', user_id: userId })
          .select()
      }

      const { data: settings } = await supabase
        .from('user_settings')
        .select('ai_credits_remaining, paid_credits')
        .eq('user_id', userId)
        .single()
      const currentLegacy = settings?.ai_credits_remaining ?? 0
      const currentPaid   = settings?.paid_credits ?? 0
      const updatePayload: Record<string, number> = {
        ai_credits_remaining: currentLegacy + creditsToAdd,
        paid_credits: currentPaid + creditsToAdd,
      }
      await supabase
        .from('user_settings')
        .update(updatePayload)
        .eq('user_id', userId)

      // Partner commission on credit packs: 10% on Starter/Popular, 15% on
      // Pro/Max, for a referred buyer or one using a legacy partner promo code.
      // It used to be written to affiliate_conversions and never added to the
      // partner's payable balance. lib/partner-commission.ts does both.
      try {
        const CREDIT_PACK_RATES: Record<string, number> = {
          'price_1TFMI47OMwDowUuUhTrbe3oq': 0.10, // Starter 100cr
          'price_1TFMI77OMwDowUuU0wDZWcCL': 0.10, // Popular 300cr
          'price_1TFMIA7OMwDowUuUwI3SEGCR': 0.15, // Pro Pack 750cr
          'price_1TFMID7OMwDowUuU2sQgbIx9': 0.15, // Max Pack 2000cr
        }
        let partnerUserId: string | null = null

        if (session.discounts && session.discounts.length > 0) {
          for (const discount of session.discounts) {
            if (discount.promotion_code) {
              const promoCodeId = typeof discount.promotion_code === 'string'
                ? discount.promotion_code
                : discount.promotion_code.id

              const { data: promoRecord } = await supabase
                .from('affiliate_promo_codes')
                .select('id, affiliate_id, times_used, code, stripe_coupon_id, code_template')
                .like('stripe_coupon_id', `%${promoCodeId}%`)
                .maybeSingle()

              if (promoRecord?.affiliate_id) {
                // Legacy codes point at affiliate_profiles; the balance lives on
                // the `affiliates` row with the same user_id.
                const { data: profile } = await supabase
                  .from('affiliate_profiles')
                  .select('user_id')
                  .eq('id', promoRecord.affiliate_id)
                  .maybeSingle()
                partnerUserId = profile?.user_id ?? null

                // Track usage + issue fresh single-use code
                await supabase.from('affiliate_promo_codes')
                  .update({ times_used: (promoRecord.times_used ?? 0) + 1 })
                  .eq('id', promoRecord.id)
                await regenerateAffiliatePromoCode(supabase, promoRecord)
              }
            }
          }
        }

        await creditPartnerCommission(supabase, {
          buyerUserId: userId,
          amountCents: Math.max(0, (session.amount_total ?? 0) - (session.total_details?.amount_tax ?? 0)),
          sourceId:    session.id,
          kind:        'credit_pack',
          rate:        CREDIT_PACK_RATES[priceId] ?? 0.10,
          partnerUserId,
        })
      } catch (err) {
        console.warn('Credit pack affiliate commission failed (non-fatal):', err)
      }

      return NextResponse.json({ received: true })
    }

    // ── X Booster pack — one-time payment ──
    if (type === 'x_booster' && userId) {
      const postsToAdd = parseInt(session.metadata?.booster_posts ?? '0', 10)
      if (!postsToAdd) return NextResponse.json({ received: true })

      const paymentIntentId = session.payment_intent as string
      if (paymentIntentId) {
        const { data: existing } = await supabase
          .from('processed_events')
          .select('id')
          .eq('event_id', paymentIntentId)
          .maybeSingle()
        if (existing) {
          console.log('X Booster already processed:', paymentIntentId)
          return NextResponse.json({ received: true })
        }
        await supabase
          .from('processed_events')
          .insert({ event_id: paymentIntentId, type: 'x_booster', user_id: userId })
      }

      const { data: settings } = await supabase
        .from('user_settings')
        .select('twitter_booster_balance')
        .eq('user_id', userId)
        .single()
      const current = settings?.twitter_booster_balance ?? 0
      await supabase
        .from('user_settings')
        .update({ twitter_booster_balance: current + postsToAdd })
        .eq('user_id', userId)

      console.log(`[XBooster] +${postsToAdd} posts added for user ${userId}`)
      return NextResponse.json({ received: true })
    }

    // ── SOMA credit pack — one-time payment ──
    if (type === 'soma_credits' && userId) {
      const creditsToAdd  = parseInt(session.metadata?.credits ?? '0', 10)
      const workspaceId   = session.metadata?.workspace_id
      if (!creditsToAdd) return NextResponse.json({ received: true })

      const paymentIntentId = session.payment_intent as string
      if (paymentIntentId) {
        const { data: existing } = await supabase
          .from('processed_events')
          .select('id')
          .eq('event_id', paymentIntentId)
          .maybeSingle()
        if (existing) {
          console.log('SOMA credits already processed:', paymentIntentId)
          return NextResponse.json({ received: true })
        }
        await supabase
          .from('processed_events')
          .insert({ event_id: paymentIntentId, type: 'soma_credits', user_id: userId })
      }

      if (workspaceId) {
        const { data: ws } = await supabase
          .from('workspaces')
          .select('soma_credits_purchased')
          .eq('id', workspaceId)
          .single()
        const current = ws?.soma_credits_purchased ?? 0
        await supabase
          .from('workspaces')
          .update({ soma_credits_purchased: current + creditsToAdd })
          .eq('id', workspaceId)
        console.log(`[SOMA Credits] +${creditsToAdd} added to workspace ${workspaceId}`)
      }

      return NextResponse.json({ received: true })
    }

    // ── Enki subscription ──
    if (session.metadata?.enki === 'true') {
      const { plan, user_id: enkiUserId } = session.metadata
      if (enkiUserId && session.subscription) {
        const subId      = session.subscription as string
        const custId     = session.customer   as string
        const isCloudRunner = plan === 'cloud_runner'

        if (isCloudRunner) {
          // Upsert — handles users who paid before ever visiting the dashboard
          await supabase
            .from('enki_profiles')
            .upsert({
              user_id:              enkiUserId,
              tier:                 'citizen', // will be overridden if they also have a tier sub
              cloud_runner:         true,
              cloud_runner_sub_id:  subId,
              stripe_customer_id:   custId,
              updated_at:           new Date().toISOString(),
            }, { onConflict: 'user_id', ignoreDuplicates: false })
        } else {
          const tier = plan === 'emperor' ? 'emperor' : 'commander'
          // Upsert — handles users who paid before ever visiting the dashboard
          await supabase
            .from('enki_profiles')
            .upsert({
              user_id:                enkiUserId,
              tier,
              stripe_customer_id:     custId,
              stripe_subscription_id: subId,
              updated_at:             new Date().toISOString(),
            }, { onConflict: 'user_id', ignoreDuplicates: false })
        }
        console.log(`[EnkiWebhook] ${plan} activated for user ${enkiUserId}`)
      }
      return NextResponse.json({ received: true })
    }

    // ── White label add-on — set to pending, awaiting admin approval ──
    if (type === 'white_label' && userId) {
      const whiteLabelTier = session.metadata?.white_label_tier || 'basic'
      // Do NOT activate immediately — set to pending so Joshua can review
      await supabase
        .from('user_settings')
        .update({
          white_label_tier:         whiteLabelTier,
          white_label_status:       'pending',
          white_label_requested_at: new Date().toISOString(),
        })
        .eq('user_id', userId)

      // Send admin notification email
      try {
        const resend = new Resend(process.env.RESEND_API_KEY)
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
        // Fetch user email for the notification
        const { data: authUser } = await supabase.auth.admin.getUserById(userId)
        const userEmail = authUser?.user?.email ?? userId
        await logIfRejected('stripe webhook: white label request notice', resend.emails.send({
          from: 'SocialMate <hello@socialmate.studio>',
          replyTo: REPLY_TO,
          to:   'socialmatehq@gmail.com',
          subject: `New White Label Request — ${whiteLabelTier} — ${userEmail}`,
          html: `<p>New White Label <strong>${whiteLabelTier}</strong> request from <strong>${userEmail}</strong>.</p>
<p><a href="${appUrl}/admin/white-label">Review &amp; approve at /admin/white-label →</a></p>`,
        }))
      } catch (emailErr) {
        console.warn('[WhiteLabel] Admin notification email failed (non-fatal):', emailErr)
      }

      return NextResponse.json({ received: true })
    }

    // ── Merch order — auto-fulfill via Printify ──
    if (type === 'merch') {
      const { product_id, variant_id, printify_shop_id } = session.metadata || {}
      const shipping = (session as any).shipping_details
      const email    = (session as any).customer_details?.email || ''

      if (product_id && variant_id && shipping?.address) {
        try {
          const nameParts = (shipping.name || 'Customer').split(' ')
          const firstName = nameParts[0] || 'Customer'
          const lastName  = nameParts.slice(1).join(' ') || ''

          const shopId = printify_shop_id || process.env.PRINTIFY_SHOP_ID || '27238436'
          const orderRes = await fetch(
            `https://api.printify.com/v1/shops/${shopId}/orders.json`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${process.env.PRINTIFY_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                external_id:               session.id,
                line_items: [{
                  product_id,
                  variant_id: Number(variant_id),
                  quantity:   1,
                }],
                shipping_method:            1,
                send_shipping_notification: true,
                address_to: {
                  first_name: firstName,
                  last_name:  lastName,
                  email,
                  country:    shipping.address.country   || 'US',
                  region:     shipping.address.state     || '',
                  address1:   shipping.address.line1     || '',
                  address2:   shipping.address.line2     || '',
                  city:       shipping.address.city      || '',
                  zip:        shipping.address.postal_code || '',
                },
              }),
            }
          )

          if (!orderRes.ok) {
            const errText = await orderRes.text()
            console.error('[MerchWebhook] Printify order failed:', errText)
          } else {
            console.log('[MerchWebhook] Printify order created for session:', session.id)
          }
        } catch (err) {
          console.error('[MerchWebhook] Printify order error:', err)
        }

        // SM-Give: 25% of merch profit (Joshua, Dec 14, 2026; was 75% of gross).
        // Profit needs the order's production cost, which this checkout only
        // knows if it was put in the session metadata. Without it nothing is
        // booked: an amount taken from the gross would overstate the share.
        // (/merch redirects to the Shopify shop since Nov 2026, so this path
        // has no live traffic; it had never booked a row.)
        try {
          const grossCents = session.amount_total ?? 0
          const costCents  = Number(session.metadata?.production_cost_cents)
          if (grossCents > 0 && Number.isFinite(costCents)) {
            const { error: giveErr } = await supabase.from('sm_give_allocations').insert({
              source:            'merch',
              gross_cents:       grossCents,
              give_cents:        Math.floor(Math.max(0, grossCents - costCents) * 0.25),
              stripe_session_id: session.id,
              user_id:           userId ?? null,
            })
            if (giveErr) console.warn('SM-Give merch allocation failed (non-fatal):', giveErr.message)
          } else if (grossCents > 0) {
            console.warn('[MerchWebhook] no production cost on session; SM-Give share not booked:', session.id)
          }
        } catch (err) {
          console.warn('SM-Give merch allocation failed (non-fatal):', err)
        }
      }

      return NextResponse.json({ received: true })
    }

    // ── Donation (one-time give payment) ──
    if (type === 'donation') {
      const grossCents = session.amount_total ?? 0
      if (grossCents > 0) {
        try {
          await supabase.from('sm_give_allocations').insert({
            source:            'donation',
            gross_cents:       grossCents,
            give_cents:        grossCents, // 100% of donations go to SM-Give
            stripe_session_id: session.id,
            user_id:           userId ?? null,
          })
        } catch (err) {
          console.warn('SM-Give donation allocation failed (non-fatal):', err)
        }
      }
      return NextResponse.json({ received: true })
    }

    // ── Creator tip — mark as paid ──
    if (type === 'creator_tip') {
      const tipId = session.metadata?.tip_id
      if (tipId) {
        try {
          await supabase
            .from('creator_tips')
            .update({
              status: 'paid',
              stripe_checkout_session_id: session.id,
              stripe_payment_intent_id: session.payment_intent as string | null,
            })
            .eq('id', tipId)
        } catch (err) {
          console.warn('Creator tip update failed (non-fatal):', err)
        }
      }
      return NextResponse.json({ received: true })
    }

    // ── Creator subscription — record new fan subscriber ──
    if (type === 'creator_subscription') {
      const { creator_monetization_id, workspace_id } = session.metadata || {}
      if (creator_monetization_id && workspace_id) {
        try {
          const customerDetails = (session as any).customer_details
          const subscription = session.subscription as string | null
          await supabase
            .from('creator_fan_subscriptions')
            .upsert({
              workspace_id,
              creator_monetization_id,
              subscriber_email: customerDetails?.email || '',
              subscriber_name:  customerDetails?.name  || null,
              stripe_subscription_id: subscription,
              stripe_customer_id:     session.customer as string | null,
              status: 'active',
            }, { onConflict: 'stripe_subscription_id' })
        } catch (err) {
          console.warn('Creator fan subscription record failed (non-fatal):', err)
        }
      }
      return NextResponse.json({ received: true })
    }

    // ── Creator post one-time unlock ──
    if (type === 'creator_post_unlock') {
      const { post_id, unlock_id } = session.metadata || {}
      if (unlock_id) {
        try {
          await supabase
            .from('creator_post_unlocks')
            .update({
              status: 'paid',
              stripe_session_id: session.id,
              buyer_email: (session as any).customer_details?.email || null,
              paid_at: new Date().toISOString(),
            })
            .eq('id', unlock_id)
        } catch (err) {
          console.warn('Creator post unlock update failed (non-fatal):', err)
        }
      }
      return NextResponse.json({ received: true })
    }

    // ── X Booster — one-time post top-up pack ──
    if (type === 'twitter_booster' && userId) {
      try {
        const tierAmounts: Record<string, number> = { spark: 50, boost: 120, surge: 250, storm: 500 }
        const tier   = session.metadata?.tier ?? ''
        const amount = tierAmounts[tier] ?? parseInt(session.metadata?.amount ?? '0', 10)

        if (amount > 0) {
          // Idempotency: use payment_intent ID
          const paymentIntentId = session.payment_intent as string
          if (paymentIntentId) {
            const { data: existing } = await supabase
              .from('processed_events')
              .select('id')
              .eq('event_id', paymentIntentId)
              .maybeSingle()

            if (existing) {
              console.log('[XBooster] Already processed:', paymentIntentId)
              return NextResponse.json({ received: true })
            }

            await supabase
              .from('processed_events')
              .insert({ event_id: paymentIntentId, type: 'twitter_booster', user_id: userId })
              .select()
          }

          const { data: settings } = await supabase
            .from('user_settings')
            .select('twitter_booster_balance')
            .eq('user_id', userId)
            .maybeSingle()

          const current = settings?.twitter_booster_balance ?? 0
          await supabase
            .from('user_settings')
            .update({ twitter_booster_balance: current + amount })
            .eq('user_id', userId)

          console.log(`[XBooster] Added ${amount} posts to user ${userId} (${tier})`)
        }
      } catch (err) {
        console.error('[XBooster] Webhook handler failed (non-fatal):', err)
      }
      return NextResponse.json({ received: true })
    }

    // ── TikTok pack: scheduled TikTok videos past the month (lib/tiktok-pack.ts) ──
    // Okayed by Joshua by name, Nov 28, 2026 (#854). Credits a paid session
    // only (Stripe: fulfil on payment_status), once per payment, with the size
    // the session bought. A failed read or write answers 500 before anything is
    // recorded as processed, so Stripe's retry can credit it.
    if (type === TIKTOK_PACK_TYPE && userId) {
      const videos = packVideosFromMetadata(session.metadata)
      if (!videos || session.payment_status !== 'paid') {
        console.warn(`[TikTokPack] not credited: videos=${session.metadata?.videos ?? ''} payment_status=${session.payment_status}`)
        return NextResponse.json({ received: true })
      }

      const eventKey = (session.payment_intent as string | null) || session.id
      const { data: seen, error: seenErr } = await supabase
        .from('processed_events')
        .select('id')
        .eq('event_id', eventKey)
        .maybeSingle()
      if (seenErr) {
        console.error('[TikTokPack] could not check processed_events:', seenErr.message)
        return NextResponse.json({ error: 'Could not check this payment; retry' }, { status: 500 })
      }
      if (seen) {
        console.log('[TikTokPack] already credited:', eventKey)
        return NextResponse.json({ received: true })
      }

      const { data: ws, error: wsErr } = await supabase
        .from('workspaces')
        .select('id, tiktok_booster_credits')
        .eq('owner_id', userId)
        .eq('is_personal', true)
        .limit(1)
        .maybeSingle()
      if (wsErr || !ws) {
        console.error(`[TikTokPack] no personal workspace to credit for ${userId}:`, wsErr?.message ?? 'none found')
        return NextResponse.json({ error: 'Could not credit this payment; retry' }, { status: 500 })
      }

      const { error: addErr } = await supabase
        .from('workspaces')
        .update({ tiktok_booster_credits: (ws.tiktok_booster_credits ?? 0) + videos })
        .eq('id', ws.id)
      if (addErr) {
        console.error(`[TikTokPack] could not add ${videos} videos for ${userId}:`, addErr.message)
        return NextResponse.json({ error: 'Could not credit this payment; retry' }, { status: 500 })
      }

      const { error: markErr } = await supabase
        .from('processed_events')
        .insert({ event_id: eventKey, type: TIKTOK_PACK_TYPE, user_id: userId })
      if (markErr) console.error('[TikTokPack] credited, but could not record the payment as processed:', markErr.message)

      console.log(`[TikTokPack] +${videos} scheduled TikTok videos for ${userId}`)
      return NextResponse.json({ received: true })
    }

    // ── Base plan subscription via checkout ──
    if (!session.subscription) return NextResponse.json({ received: true })

    const customerId   = session.customer as string
    const subscription = await stripe.subscriptions.retrieve(session.subscription as string)
    const { plan, whiteLabelActive, whiteLabelTier, isWhiteLabelOnly, hermesActive, hermesTier, somaAddon } = resolveSubscription(subscription)

    // HERMES activates immediately on payment — no approval flow like White
    // Label. Runs whether or not this checkout also bundled a base-plan price,
    // and is tracked by its own subscription id (not user_settings.stripe_subscription_id,
    // which belongs to the base plan) so cancelling one never touches the other.
    if (hermesActive && userId) {
      try {
        await supabase.from('user_settings').update({
          hermes_active:          true,
          hermes_tier:            hermesTier,
          hermes_subscription_id: subscription.id,
        }).eq('user_id', userId)
      } catch (err) {
        console.error('[HERMES] activation failed (non-fatal):', err)
      }
    }

    // SOMA Autopilot/Full Send — same gap as HERMES had: real checkout has
    // existed since PR #445, nothing here ever flipped the flag. Scoped to a
    // workspace (Autopilot/Full Send are per-workspace, not per-user, since an
    // Agency account runs SOMA per client) — the checkout call passes
    // workspaceId for exactly this; falls back to the buyer's personal
    // workspace if it's missing for any reason.
    if (somaAddon && userId) {
      try {
        const targetWorkspaceId = session.metadata?.workspace_id || (
          await supabase.from('workspaces').select('id').eq('owner_id', userId).eq('is_personal', true).maybeSingle()
        ).data?.id

        if (targetWorkspaceId) {
          await supabase.from('workspaces').update({
            soma_autopilot_enabled:      true,
            soma_full_send_enabled:      somaAddon === 'full_send',
            soma_addon_subscription_id:  subscription.id,
          }).eq('id', targetWorkspaceId)
        } else {
          console.error('[SOMA addon] no workspace resolved for user', userId)
        }
      } catch (err) {
        console.error('[SOMA addon] activation failed (non-fatal):', err)
      }
    }

    if (isWhiteLabelOnly || !plan) return NextResponse.json({ received: true })

    // Read current state BEFORE upsert to preserve credits correctly
    const { data: existingSettings } = await supabase
      .from('user_settings')
      .select('plan, ai_credits_remaining')
      .eq('user_id', userId)
      .maybeSingle()

    // If already on this plan, subscription.updated already handled credits — don't overwrite
// Only set credits if this is a genuinely new subscription (no prior plan or different plan)
const alreadyOnPlan = existingSettings?.plan === plan
const creditsToSet = alreadyOnPlan
  ? (existingSettings?.ai_credits_remaining ?? PLAN_CREDITS[normalizePlan(plan)] ?? 100)
  : existingSettings
    ? resolveCreditsOnPlanChange(existingSettings.plan, plan, existingSettings.ai_credits_remaining ?? 0)
    : PLAN_CREDITS[normalizePlan(plan)] ?? 100

    // Do NOT set white_label_active here — it is controlled exclusively by the admin approval flow.
    // White label is purchased via a separate checkout (type='white_label') and goes through pending → active.
    await supabase.from('user_settings').upsert({
      user_id:                    userId,
      plan,
      stripe_customer_id:         customerId,
      stripe_subscription_id:     subscription.id,
      plan_expires_at:            safeDate((subscription as any).current_period_end),
      ai_credits_remaining:       creditsToSet,
      monthly_credits_remaining:  creditsToSet,
      ai_credits_total:           PLAN_CREDITS[normalizePlan(plan)] ?? 100,
      ai_credits_reset_at:        new Date().toISOString(),
    }, { onConflict: 'user_id' })

    await syncWorkspacePlan(supabase, userId, plan)

    // SM-Give: record 2% of subscription payment
    try {
      const grossCents = session.amount_total ?? 0
      if (grossCents > 0) {
        await supabase.from('sm_give_allocations').insert({
          source:            'subscription',
          gross_cents:       grossCents,
          give_cents:        Math.floor(grossCents * 0.02),
          stripe_session_id: session.id,
          user_id:           userId ?? null,
        })
      }
    } catch (err) {
      console.warn('SM-Give subscription allocation failed (non-fatal):', err)
    }

    // Partner commission and referral credits are paid from
    // invoice.payment_succeeded, once per paid invoice (see
    // creditInvoiceCommission). Paying here too would double the first payment.

    // Track affiliate promo code usage + regenerate (single-use codes)
    try {
      if (session.discounts && session.discounts.length > 0) {
        for (const discount of session.discounts) {
          if (discount.promotion_code) {
            const promoCodeId = typeof discount.promotion_code === 'string'
              ? discount.promotion_code
              : discount.promotion_code.id

            // stripe_coupon_id stores "couponId|promoCodeId" or just couponId
            const { data: promoRecord } = await supabase
              .from('affiliate_promo_codes')
              .select('id, times_used, code, stripe_coupon_id, code_template, affiliate_id')
              .like('stripe_coupon_id', `%${promoCodeId}%`)
              .maybeSingle()

            if (promoRecord) {
              await supabase
                .from('affiliate_promo_codes')
                .update({ times_used: (promoRecord.times_used ?? 0) + 1 })
                .eq('id', promoRecord.id)
              // Regenerate single-use code so affiliate always has a fresh one
              await regenerateAffiliatePromoCode(supabase, promoRecord)
            }
          }
        }
      }
    } catch (err) {
      console.warn('Promo code usage tracking failed (non-fatal):', err)
    }

    // A partner code no longer pays a one-off commission here. The checkout
    // route records the buyer as the partner's referral (recordCodeReferral),
    // so the code earns on every invoice, the same as the link.
  }

  // ── SUBSCRIPTION UPDATED ────────────────────────────────────────────────────
  if (event.type === 'customer.subscription.updated') {
    const subscription = event.data.object as Stripe.Subscription
    const { plan, whiteLabelActive, whiteLabelTier, isWhiteLabelOnly, hermesActive, hermesTier, somaAddon } = resolveSubscription(subscription)

    // White-label-only renewal — only update if already approved (don't re-activate pending/rejected)
    if (isWhiteLabelOnly) {
      await supabase
        .from('user_settings')
        .update({ white_label_tier: whiteLabelTier })
        .eq('stripe_customer_id', subscription.customer as string)
        .eq('white_label_status', 'active') // only touch if already admin-approved
      return NextResponse.json({ received: true })
    }

    // HERMES tier change (Starter <-> Pro) on an existing HERMES subscription.
    // Tracked by hermes_subscription_id specifically so this never touches the
    // base-plan subscription tracked by stripe_subscription_id.
    if (hermesActive) {
      await supabase
        .from('user_settings')
        .update({ hermes_active: true, hermes_tier: hermesTier })
        .eq('hermes_subscription_id', subscription.id)
      if (plan === null) return NextResponse.json({ received: true })
    }

    // SOMA addon renewal/tier-change, tracked by soma_addon_subscription_id
    // specifically so this never touches the base-plan subscription.
    if (somaAddon) {
      await supabase
        .from('workspaces')
        .update({ soma_autopilot_enabled: true, soma_full_send_enabled: somaAddon === 'full_send' })
        .eq('soma_addon_subscription_id', subscription.id)
      if (plan === null) return NextResponse.json({ received: true })
    }

    // A non-plan subscription (e.g. Enki) must NOT return here — it falls through
    // to the Enki subscription.updated handler below, which is otherwise unreachable.
    if (plan) {
      const { data: current } = await supabase
        .from('user_settings')
        .select('user_id, plan, ai_credits_remaining')
        .eq('stripe_subscription_id', subscription.id)
        .single()

      const planChanged    = current?.plan !== plan
      // Do NOT include white_label_active — that is controlled exclusively by admin approval flow
      const updatePayload: Record<string, any> = {
        plan,
        plan_expires_at: safeDate((subscription as any).current_period_end),
      }

      if (planChanged) {
        // subscription.updated fires after checkout.session.completed on upgrades
        // At this point credits may already be correct from checkout handler — don't overwrite
        // unless this is a direct subscription modification (not via checkout)
        const creditsToSet = resolveCreditsOnPlanChange(
          current?.plan ?? null,
          plan,
          current?.ai_credits_remaining ?? 0
        )
        updatePayload.ai_credits_remaining      = creditsToSet
        updatePayload.monthly_credits_remaining = creditsToSet
        updatePayload.ai_credits_total          = PLAN_CREDITS[normalizePlan(plan)] ?? 100
        updatePayload.ai_credits_reset_at       = new Date().toISOString()
      }
      // No plan change = renewal, don't touch credits

      await supabase
        .from('user_settings')
        .update(updatePayload)
        .eq('stripe_subscription_id', subscription.id)

      await syncWorkspacePlan(supabase, current?.user_id, plan)

      // No commission here. This event fires on any change to a subscription
      // (a renewal, but also a card update or a cancel toggle), and it used to
      // pay a flat $8 or $29 x 30% every time. Partners are paid per invoice
      // in invoice.payment_succeeded.
    }
  }

  // ── ENKI SUBSCRIPTION UPDATED ───────────────────────────────────────────────
  if (event.type === 'customer.subscription.updated') {
    const subscription = event.data.object as Stripe.Subscription
    const { tier: enkiTier, isCloudRunner } = resolveEnkiSubscription(subscription)

    if (enkiTier || isCloudRunner) {
      if (subscription.status === 'active') {
        if (enkiTier) {
          await supabase
            .from('enki_profiles')
            .update({ tier: enkiTier, updated_at: new Date().toISOString() })
            .eq('stripe_subscription_id', subscription.id)
        }
        if (isCloudRunner) {
          await supabase
            .from('enki_profiles')
            .update({ cloud_runner: true, updated_at: new Date().toISOString() })
            .eq('cloud_runner_sub_id', subscription.id)
        }
      } else if (['past_due', 'canceled', 'unpaid'].includes(subscription.status)) {
        if (enkiTier) {
          await supabase
            .from('enki_profiles')
            .update({ tier: 'citizen', stripe_subscription_id: null, updated_at: new Date().toISOString() })
            .eq('stripe_subscription_id', subscription.id)
        }
        if (isCloudRunner) {
          await supabase
            .from('enki_profiles')
            .update({ cloud_runner: false, cloud_runner_sub_id: null, updated_at: new Date().toISOString() })
            .eq('cloud_runner_sub_id', subscription.id)
        }
      }
      return NextResponse.json({ received: true })
    }
  }

  // ── SUBSCRIPTION DELETED ────────────────────────────────────────────────────
  if (event.type === 'customer.subscription.deleted') {
    const subscription = event.data.object as Stripe.Subscription

    // Enki subscription cancelled — revert tier / cloud runner
    const { tier: enkiTier, isCloudRunner } = resolveEnkiSubscription(subscription)
    if (enkiTier) {
      await supabase
        .from('enki_profiles')
        .update({ tier: 'citizen', stripe_subscription_id: null, updated_at: new Date().toISOString() })
        .eq('stripe_subscription_id', subscription.id)
      return NextResponse.json({ received: true })
    }
    if (isCloudRunner) {
      await supabase
        .from('enki_profiles')
        .update({ cloud_runner: false, cloud_runner_sub_id: null, updated_at: new Date().toISOString() })
        .eq('cloud_runner_sub_id', subscription.id)
      return NextResponse.json({ received: true })
    }

    // ── Creator fan subscription cancelled ──
    if (subscription.metadata?.type === 'creator_subscription') {
      try {
        await supabase
          .from('creator_fan_subscriptions')
          .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
          .eq('stripe_subscription_id', subscription.id)
      } catch (err) {
        console.warn('Creator fan sub cancellation update failed (non-fatal):', err)
      }
      return NextResponse.json({ received: true })
    }

    const { isWhiteLabelOnly, hermesActive, somaAddon } = resolveSubscription(subscription)

    if (isWhiteLabelOnly) {
      await supabase
        .from('user_settings')
        .update({ white_label_active: false, white_label_tier: null })
        .eq('stripe_customer_id', subscription.customer as string)
      return NextResponse.json({ received: true })
    }

    if (hermesActive) {
      await supabase
        .from('user_settings')
        .update({ hermes_active: false, hermes_tier: null, hermes_subscription_id: null })
        .eq('hermes_subscription_id', subscription.id)
      return NextResponse.json({ received: true })
    }

    if (somaAddon) {
      await supabase
        .from('workspaces')
        .update({ soma_autopilot_enabled: false, soma_full_send_enabled: false, soma_addon_subscription_id: null })
        .eq('soma_addon_subscription_id', subscription.id)
      return NextResponse.json({ received: true })
    }

    const { data: userSettings } = await supabase
      .from('user_settings')
      .select('user_id')
      .eq('stripe_subscription_id', subscription.id)
      .single()

    await supabase
      .from('user_settings')
      .update({
        plan:                      'free',
        white_label_active:        false,
        white_label_tier:          null,
        stripe_subscription_id:    null,
        plan_expires_at:           null,
        monthly_credits_remaining: 50,
        ai_credits_remaining:      50,
        ai_credits_total:          50,
        ai_credits_reset_at:       new Date().toISOString(),
      })
      .eq('stripe_subscription_id', subscription.id)

    // Downgrade the workspaces too, or a cancelled subscriber keeps every
    // workspace-gated paid feature forever.
    await syncWorkspacePlan(supabase, userSettings?.user_id, 'free')

    if (userSettings?.user_id) {
      await handleAffiliateChurn(supabase, userSettings.user_id)
    }
  }

  // ── INVOICE PAID (subscription renewal) ────────────────────────────────────
  if (event.type === 'invoice.payment_succeeded') {
    const invoice = event.data.object as Stripe.Invoice
    const subscriptionId = invoiceSubscriptionId(invoice)

    // Partner commission, every paid subscription invoice. Non-fatal: a
    // failure here must never fail the webhook for the payment itself.
    if (subscriptionId && (invoice.amount_paid ?? 0) > 0) {
      try {
        await creditInvoiceCommission(supabase, invoice, subscriptionId)
      } catch (err) {
        console.warn('[commission] invoice commission failed (non-fatal):', err)
      }
    }

    // Only track renewals (billing_reason = 'subscription_cycle'), not initial checkout
    if ((invoice as any).billing_reason === 'subscription_cycle' && subscriptionId) {
      try {
        const amountPaidCents = invoice.amount_paid ?? 0
        if (amountPaidCents > 0) {
          await supabase.from('sm_give_allocations').insert({
            source:            'subscription_renewal',
            gross_cents:       amountPaidCents,
            give_cents:        Math.floor(amountPaidCents * 0.02),
            stripe_session_id: invoice.id,
            user_id:           null,
          })
        }
      } catch (err) {
        console.warn('SM-Give renewal allocation failed (non-fatal):', err)
      }
    }
  }

  return NextResponse.json({ received: true })
}