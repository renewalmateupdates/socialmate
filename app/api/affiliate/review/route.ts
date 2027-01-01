export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { Resend } from 'resend'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { ensurePartnerProfile, ensureReferralCode, partnerReferralLink, syncPartnerProfileStatus } from '@/lib/partners'
import { getSignedInUser } from '@/lib/mfa'
function getResend() { return new Resend(process.env.RESEND_API_KEY!) }


function getAdminSupabase() {
  return createClient<any>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return cookieStore.get(name)?.value },
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
  if (!user || user.email !== adminEmail) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { affiliate_id, action, rejection_reason } = await req.json()

  // approve/reject act on a pending application. suspend/reactivate act on one
  // that is already live — without them the only way to cut an active affiliate
  // was raw SQL against production, which is how one stayed 'active' in the
  // table for four months after being cut.
  const ACTIONS = ['approve', 'reject', 'suspend', 'reactivate']
  if (!affiliate_id || !ACTIONS.includes(action)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const adminSupabase = getAdminSupabase()

  const { data: affiliate, error: fetchError } = await adminSupabase
    .from('affiliates')
    .select('*, user_id')
    .eq('id', affiliate_id)
    .single()

  if (fetchError || !affiliate) {
    return NextResponse.json({ error: 'Affiliate not found' }, { status: 404 })
  }

  // ── Suspend / reactivate ────────────────────────────────────────────────
  // Everything downstream gates on status === 'active': the Stripe webhook's
  // commission handler, /api/affiliate/check-code, and the /refer/[code]
  // landing page all bail out on anything else. So flipping the status is the
  // whole cut — no other table needs touching.
  //
  // Deliberately left alone: referral_conversions rows and the commission ledger.
  // That is money already earned before the cut, and erasing it to tidy the
  // row would quietly delete a payout obligation. Suspension stops the meter;
  // it does not claw back.
  //
  // Also deliberately silent — no email. Approve and reject notify because the
  // person is waiting on an answer they asked for. A suspension is a business
  // decision whose wording is the founder's to choose, not a template's.
  if (action === 'suspend' || action === 'reactivate') {
    const nextStatus = action === 'suspend' ? 'suspended' : 'active'

    const { error } = await adminSupabase
      .from('affiliates')
      .update({
        status:      nextStatus,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.email,
        // The table has one free-text field for review notes. On reactivate we
        // clear it so a stale suspension reason doesn't sit on a live account.
        rejection_reason: action === 'suspend' ? (rejection_reason || null) : null,
      })
      .eq('id', affiliate_id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // The partner portal checks its own copy of the status at login and on
    // payout requests, so a suspension has to reach it too.
    await syncPartnerProfileStatus(adminSupabase, affiliate.user_id, nextStatus)

    return NextResponse.json({ success: true, action: `${action}d`, status: nextStatus })
  }

  const { data: authUser } = await adminSupabase.auth.admin.getUserById(affiliate.user_id)
  const email = authUser?.user?.email

  if (action === 'approve') {
    const { error } = await adminSupabase
      .from('affiliates')
      .update({
        status: 'active',
        joined_at: new Date().toISOString(),
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.email,
        rejection_reason: null,
      })
      .eq('id', affiliate_id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Without a portal profile the approved partner can't get past /partners.
    if (email) {
      await ensurePartnerProfile(adminSupabase, { userId: affiliate.user_id, email, fullName: affiliate.full_name })
    }
    // Partners who signed up through /partners may have no referral code yet;
    // the old email printed "?ref=undefined" for them.
    const referralCode = await ensureReferralCode(adminSupabase, affiliate.user_id)

    if (email) {
      const appUrl       = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
      const referralLink = partnerReferralLink(referralCode) ?? `${appUrl}/partners/dashboard`

      await logIfRejected('api/affiliate/review:127', getResend().emails.send({
        from: 'SocialMate <hello@socialmate.studio>',
        replyTo: REPLY_TO,
        to: email,
        subject: '🎉 You\'re approved — welcome to the SocialMate Affiliate Program!',
        html: `
          <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 32px; color: #111;">
            <div style="font-size: 24px; font-weight: 800; margin-bottom: 8px;">SocialMate Studio</div>
            <hr style="border: none; border-top: 1px solid #eee; margin: 16px 0;" />
            <h2 style="font-size: 20px; font-weight: 700; margin-bottom: 8px;">You're in! 🎉</h2>
            <p style="color: #555; font-size: 15px; line-height: 1.6;">
              Your application to the SocialMate Affiliate Program has been approved.
              You're starting at <strong>30% recurring commission</strong> — and unlock
              <strong>40%</strong> once you hit 100 active referrals.
            </p>
            <div style="background: #f9f9f9; border-radius: 12px; padding: 20px; margin: 24px 0;">
              <div style="font-size: 12px; font-weight: 600; color: #999; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">Your Referral Link</div>
              <div style="font-family: monospace; font-size: 14px; color: #111; word-break: break-all;">${referralLink}</div>
            </div>
            <p style="color: #555; font-size: 14px; line-height: 1.6;">
              Share your link anywhere — every user who signs up and subscribes earns you commission automatically.
              Next, log in to the <a href="${appUrl}/partners" style="color: #000; font-weight: 600;">partner portal</a> with this email to accept the partner agreement and set up payouts, then track earnings and referrals there.
            </p>
            <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
            <p style="color: #aaa; font-size: 12px;">SocialMate · 60-day hold on new commission · Payouts through Stripe once you reach $25</p>
          </div>
        `,
      }))
    }

    return NextResponse.json({ success: true, action: 'approved' })

  } else {
    const { error } = await adminSupabase
      .from('affiliates')
      .update({
        status: 'rejected',
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.email,
        rejection_reason: rejection_reason || null,
      })
      .eq('id', affiliate_id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    if (email) {
      await logIfRejected('api/affiliate/review:173', getResend().emails.send({
        from: 'SocialMate <hello@socialmate.studio>',
        replyTo: REPLY_TO,
        to: email,
        subject: 'Your SocialMate Affiliate Application',
        html: `
          <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 32px; color: #111;">
            <div style="font-size: 24px; font-weight: 800; margin-bottom: 8px;">SocialMate Studio</div>
            <hr style="border: none; border-top: 1px solid #eee; margin: 16px 0;" />
            <h2 style="font-size: 20px; font-weight: 700; margin-bottom: 8px;">Application Update</h2>
            <p style="color: #555; font-size: 15px; line-height: 1.6;">
              Thank you for applying to the SocialMate Affiliate Program. After review,
              we're unable to approve your application at this time.
            </p>
            ${rejection_reason ? `
            <div style="background: #fff5f5; border: 1px solid #fee2e2; border-radius: 12px; padding: 16px; margin: 20px 0;">
              <div style="font-size: 12px; font-weight: 600; color: #999; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px;">Reason</div>
              <div style="font-size: 14px; color: #dc2626;">${rejection_reason}</div>
            </div>` : ''}
            <p style="color: #555; font-size: 14px; line-height: 1.6;">
              If you have questions, reply to this email or reach out through your account dashboard.
            </p>
            <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
            <p style="color: #aaa; font-size: 12px;">SocialMate</p>
          </div>
        `,
      }))
    }

    return NextResponse.json({ success: true, action: 'rejected' })
  }
}