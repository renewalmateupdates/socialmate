import type { SupabaseClient } from '@supabase/supabase-js'

// One partner, two tables, joined by user_id:
//
//   affiliates          the application, the approval status and the rate.
//   affiliate_profiles  the partner portal: agreement, Stripe Connect payout
//                       account, W-9. Commissions and payout requests belong to
//                       it (lib/affiliate-balance.ts works the balance out).
//
// The two ways in each created only one of them. Approving an application in
// /admin/affiliates wrote `affiliates` and nothing else, so the approved partner
// could not get past the /partners login. Accepting an invite from
// /admin/partners wrote `affiliate_profiles` and nothing else, so the partner
// could log in, but the webhook never found them and they never earned a cent.
// Both paths now call these helpers so a partner always has both rows.
//
// A partner's referral link is ?ref=<user_settings.referral_code>: proxy.ts
// stores it in the sm_ref cookie and app/auth/callback/route.ts turns it into a
// referral_conversions row at signup, which is what the webhook pays on. The
// portal used to show ?aff=<profile id>, which nothing in the app reads.

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'

// Same format app/affiliate/page.tsx has always generated.
export async function ensureReferralCode(db: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await db
    .from('user_settings')
    .select('referral_code')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) console.warn('[partners] referral code lookup failed:', error.message)
  if (data?.referral_code) return data.referral_code

  // Partners who signed up through /partners never went through the main auth
  // callback, so they may have no user_settings row at all; the upsert creates it.
  const code = `ref_${userId.slice(0, 8)}`
  const { error: upsertErr } = await db
    .from('user_settings')
    .upsert({ user_id: userId, referral_code: code }, { onConflict: 'user_id' })
  if (upsertErr) {
    console.warn('[partners] referral code save failed:', upsertErr.message)
    return null
  }
  return code
}

export function partnerReferralLink(code: string | null, path = '/'): string | null {
  if (!code) return null
  return `${APP_URL}${path}?ref=${encodeURIComponent(code)}`
}

// After an admin approves an application: give the partner a portal profile so
// /partners lets them in to sign the agreement and set up payouts.
export async function ensurePartnerProfile(
  db: SupabaseClient,
  params: { userId: string; email: string; fullName?: string | null },
): Promise<void> {
  const { data: existing, error } = await db
    .from('affiliate_profiles')
    .select('id, status')
    .eq('user_id', params.userId)
    .maybeSingle()
  if (error) console.warn('[partners] profile lookup failed:', error.message)

  if (existing) {
    if (existing.status !== 'active') {
      const { error: updErr } = await db
        .from('affiliate_profiles')
        .update({ status: 'active', updated_at: new Date().toISOString() })
        .eq('id', existing.id)
      if (updErr) console.warn('[partners] profile activate failed:', updErr.message)
    }
    return
  }

  const { error: insErr } = await db.from('affiliate_profiles').insert({
    user_id:   params.userId,
    email:     params.email.toLowerCase(),
    full_name: params.fullName || null,
    status:    'active',
  })
  if (insErr) console.warn('[partners] profile create failed:', insErr.message)
}

// After an invited partner finishes onboarding: give them the `affiliates` row
// the webhook pays into. An invite is the approval, so it starts active, except
// that an admin's suspension is never undone here.
export async function ensureAffiliateRecord(
  db: SupabaseClient,
  params: { userId: string; fullName?: string | null },
): Promise<void> {
  const { data: existing, error } = await db
    .from('affiliates')
    .select('id, status')
    .eq('user_id', params.userId)
    .maybeSingle()
  if (error) console.warn('[partners] affiliate lookup failed:', error.message)

  const now = new Date().toISOString()

  if (existing) {
    if (existing.status !== 'active' && existing.status !== 'suspended') {
      const { error: updErr } = await db
        .from('affiliates')
        .update({ status: 'active', joined_at: now, reviewed_at: now, reviewed_by: 'invite' })
        .eq('id', existing.id)
      if (updErr) console.warn('[partners] affiliate activate failed:', updErr.message)
    }
    return
  }

  const { error: insErr } = await db.from('affiliates').insert({
    user_id:        params.userId,
    status:         'active',
    full_name:      params.fullName || null,
    promotion_plan: 'Invited by SocialMate',
    why_good_fit:   'Invited by SocialMate',
    applied_at:     now,
    joined_at:      now,
    reviewed_at:    now,
    reviewed_by:    'invite',
  })
  if (insErr) console.warn('[partners] affiliate create failed:', insErr.message)
}

/** An invite sent with a code: { invite_token, coupon_id } in usage_events. */
export const INVITE_CODE_EVENT = 'partner_invite_code'

/** The code their invite came with is theirs from now on. Never one that has gone to someone else. */
async function giveInvitedCode(db: SupabaseClient, userId: string, inviteToken: string | null | undefined): Promise<void> {
  if (!inviteToken) return
  const [{ data: kept, error }, { data: partner, error: partnerErr }] = await Promise.all([
    db.from('usage_events').select('metadata').eq('event_type', INVITE_CODE_EVENT).contains('metadata', { invite_token: inviteToken }).limit(1),
    db.from('affiliates').select('id').eq('user_id', userId).maybeSingle(),
  ])
  if (error || partnerErr) { console.error('[partners] invited code not read:', (error ?? partnerErr)?.message); return }
  const couponId = (kept?.[0]?.metadata as { coupon_id?: string } | undefined)?.coupon_id
  if (!couponId || !partner) return
  const { error: giveErr } = await db.from('coupons').update({ affiliate_id: partner.id }).eq('id', couponId).is('affiliate_id', null)
  if (giveErr) console.error('[partners] invited code not given:', giveErr.message)
}

/**
 * The last step of onboarding, whichever way the partner gets there: coming back
 * from Stripe's payout form, or skipping it. Both used to have their own copy,
 * and the Stripe one never made the `affiliates` row above, so a partner who set
 * up payouts was the one who never earned (Dec 24, 2026).
 *
 * A suspended or rejected partner stays that way. `first` is false on a repeat
 * (Stripe's return link reloaded), so the welcome goes out once.
 */
export async function finishPartnerOnboarding(
  db: SupabaseClient,
  profile: { id: string; user_id: string; status: string | null; full_name?: string | null; onboarding_completed?: boolean | null; invite_token?: string | null },
): Promise<{ ok: false } | { ok: true; first: boolean; referralCode: string | null }> {
  if (profile.status === 'suspended' || profile.status === 'rejected') return { ok: false }
  const { error } = await db
    .from('affiliate_profiles')
    .update({ onboarding_completed: true, status: 'active' })
    .eq('id', profile.id)
  if (error) console.warn('[partners] onboarding finish failed:', error.message)
  await ensureAffiliateRecord(db, { userId: profile.user_id, fullName: profile.full_name })
  await giveInvitedCode(db, profile.user_id, profile.invite_token)
  return { ok: true, first: !profile.onboarding_completed, referralCode: await ensureReferralCode(db, profile.user_id) }
}

// Keep the portal in step with a suspension or reactivation made in
// /admin/affiliates; the portal login and payout requests check this status.
export async function syncPartnerProfileStatus(
  db: SupabaseClient,
  userId: string,
  status: 'active' | 'suspended',
): Promise<void> {
  const { error } = await db
    .from('affiliate_profiles')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
  if (error) console.warn('[partners] profile status sync failed:', error.message)
}
