export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { Resend } from 'resend'
import { payoutConfirmationEmail, payoutApprovedEmail, payoutSentEmail } from '@/lib/emails/affiliateEmails'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { MIN_PAYOUT_CENTS, OPEN_PAYOUTS, PAYOUT_HOLD_DAYS, partnerMoney, rowIdFor } from '@/lib/affiliate-balance'
import { needsTaxForm, PAYOUTS_OPEN, PAYOUT_NOTE, TAX_FORM_NOTE } from '@/lib/partner-payouts'
import { getSignedInUser } from '@/lib/mfa'
import { getStripe, stripe } from '@/lib/stripe'
import { cancelRefundedCommissions } from '@/lib/partner-refunds'
import { isStripeTransfer, transferProblem } from '@/lib/partner-transfer'

function getResend() { return new Resend(process.env.RESEND_API_KEY!) }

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

// ── GET — list payout requests (admin) ────────────────────────────────────

export async function GET(req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const isAdmin    = searchParams.get('admin') === 'true'
  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'

  const db = getAdminSupabase()

  if (isAdmin) {
    if (user.email !== adminEmail) {
      return NextResponse.json({ forbidden: true }, { status: 403 })
    }

    const { data: payouts } = await db
      .from('affiliate_payouts')
      .select(`
        *,
        affiliate_profiles!inner (email, full_name)
      `)
      .order('requested_at', { ascending: false })

    const enriched = (payouts ?? []).map((p: any) => ({
      ...p,
      affiliate_email: p.affiliate_profiles?.email,
      affiliate_name:  p.affiliate_profiles?.full_name,
    }))

    return NextResponse.json({ payouts: enriched })
  }

  // Affiliate own payouts
  const { data: profile } = await db
    .from('affiliate_profiles')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile) return NextResponse.json({ payouts: [] })

  const { data: payouts } = await db
    .from('affiliate_payouts')
    .select('*')
    .eq('affiliate_id', profile.id)
    .order('requested_at', { ascending: false })

  return NextResponse.json({ payouts: payouts ?? [] })
}

// ── POST — affiliate requests payout ─────────────────────────────────────

export async function POST(req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!PAYOUTS_OPEN) return NextResponse.json({ error: PAYOUT_NOTE }, { status: 403 })

  const db = getAdminSupabase()

  const { data: profile } = await db
    .from('affiliate_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile || profile.status !== 'active') {
    return NextResponse.json({ error: 'Active affiliate account required' }, { status: 403 })
  }

  const alreadyAsked = () => NextResponse.json({ error: 'You already have a pending payout request' }, { status: 409 })
  const cannotTell = (why: string) => {
    console.error('[partners/payout] nothing requested:', why)
    return NextResponse.json({ error: "We couldn't check your balance just now. Nothing was requested. Try again in a minute." }, { status: 503 })
  }

  const { data: before, error: beforeErr } = await db
    .from('affiliate_payouts')
    .select('id, status')
    .eq('affiliate_id', profile.id)
  if (beforeErr) return cannotTell(beforeErr.message)
  if ((before ?? []).some(p => OPEN_PAYOUTS.includes(p.status))) return alreadyAsked()

  let amount: number
  try {
    // A payment given back since the daily check must not be asked for.
    await cancelRefundedCommissions(db, getStripe, { profileId: profile.id })
    const money = (await partnerMoney(db, [profile.id]))(profile.id)
    if (needsTaxForm(money.earnedCents, profile.w9_submitted)) return NextResponse.json({ error: TAX_FORM_NOTE }, { status: 403 })
    amount = money.availableCents
  } catch (err) {
    return cannotTell(err instanceof Error ? err.message : String(err))
  }
  if (amount < MIN_PAYOUT_CENTS) {
    return NextResponse.json(
      { error: `Minimum payout is $${(MIN_PAYOUT_CENTS / 100).toFixed(2)}. You have $${(amount / 100).toFixed(2)} available.` },
      { status: 400 }
    )
  }

  // The row is what takes the money off the balance. Its id comes from the payouts
  // before it, so two requests sent at once ask for the same row and one is refused.
  const { data: payout, error } = await db
    .from('affiliate_payouts')
    .insert({
      id: rowIdFor(`payout ${[profile.id, ...(before ?? []).map(p => p.id).sort()].join(' ')}`),
      affiliate_id: profile.id,
      amount_cents: amount,
      status: 'requested',
      stripe_account_id: profile.stripe_account_id,
    })
    .select('id')
    .single()

  if (error?.code === '23505') return alreadyAsked()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Send confirmation email
  if (user.email) {
    await logIfRejected('api/partners/payout:149', getResend().emails.send({
      from: 'SocialMate Partners <hello@socialmate.studio>',
      replyTo: REPLY_TO,
      to: user.email,
      subject: 'Payout request received',
      html: payoutConfirmationEmail({
        email: user.email,
        amountCents: amount,
        payoutId: payout.id,
      }),
    }))
  }

  // Notify admin
  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
  if (adminEmail) {
    await logIfRejected('api/partners/payout:165', getResend().emails.send({
      from: 'SocialMate Partners <hello@socialmate.studio>',
      replyTo: REPLY_TO,
      to: adminEmail,
      subject: `[Partners] Payout request: $${(amount / 100).toFixed(2)} from ${user.email}`,
      html: `<p>${user.email} has requested a payout of <strong>$${(amount / 100).toFixed(2)}</strong>.</p><p>Review in the <a href="${process.env.NEXT_PUBLIC_APP_URL}/admin/partners">Admin Panel</a>.</p>`,
    }))
  }

  return NextResponse.json({ success: true, payout_id: payout.id })
}

// ── PATCH — admin answers a request, and records the money it sent ───────
//
//   requested ─ approve ─▶ approved ─ sent ─▶ paid
//       └─ reject ─▶ rejected ◀─ not_sent ─┘
//
// Nothing here moves money. Until Dec 24, 2026 nothing ever recorded that it had
// moved either: "approved" was shown as paid out, and stayed open for good, so a
// partner's second payout would have been refused as already pending.

export async function PATCH(req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
  if (user.email !== adminEmail) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id, action, reference: typed } = await req.json()
  if (!id || !action) return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  // Turning a request down only gives the money back to the balance, so that stays possible.
  if (!PAYOUTS_OPEN && (action === 'approve' || action === 'sent')) {
    return NextResponse.json({ error: 'Payouts are switched off (PAYOUTS_OPEN in lib/partner-payouts.ts). Nothing was changed.' }, { status: 403 })
  }

  const db = getAdminSupabase()

  const { data: payout } = await db
    .from('affiliate_payouts')
    .select('*, affiliate_profiles!inner (user_id, email, stripe_account_id, w9_submitted)')
    .eq('id', id)
    .single()

  if (!payout) return NextResponse.json({ error: 'Payout not found' }, { status: 404 })

  // The amount came off the balance when it was asked for (lib/affiliate-balance.ts),
  // so answering a request only changes its status, and only from the status the
  // answer is for: a second press, or a second tab, changes nothing and sends nothing.
  const answer = async (change: Record<string, string | undefined>, from = 'requested'): Promise<NextResponse | null> => {
    const { data: changed, error } = await db
      .from('affiliate_payouts')
      .update(change)
      .eq('id', id)
      .eq('status', from)
      .select('id')
    if (error?.code === '23505') return NextResponse.json({ error: 'That transfer is already recorded for another payout.' }, { status: 409 })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return changed?.length ? null : NextResponse.json({ error: from === 'requested' ? 'This request was already answered.' : 'Only an approved payout that is still waiting to be sent can be changed.' }, { status: 409 })
  }

  if (action === 'approve') {
    let balanceCents: number, earnedCents: number
    try {
      // Asked again here, because this is the last look before the money is sent by hand.
      await cancelRefundedCommissions(db, getStripe, { profileId: payout.affiliate_id })
      ;({ balanceCents, earnedCents } = (await partnerMoney(db, [payout.affiliate_id]))(payout.affiliate_id))
    } catch (err) {
      console.error('[partners/payout] not approved, the balance or the refunds could not be read:', err)
      return NextResponse.json({ error: "Couldn't check the partner's balance. Nothing was approved. Try again in a minute." }, { status: 503 })
    }
    if (needsTaxForm(earnedCents, (payout.affiliate_profiles as any).w9_submitted)) {
      return NextResponse.json({ error: 'This partner has earned $600 or more and has not sent a W-9. Nothing was approved. If they are outside the US, ask them for a W-8BEN first.' }, { status: 409 })
    }
    if (balanceCents < 0 || payout.amount_cents <= 0) {
      return NextResponse.json({ error: `This is more than the partner has earned past the ${PAYOUT_HOLD_DAYS}-day hold, which happens when a payment was refunded after they asked. Nothing was approved. Turn it down, and they can ask again for the right amount.` }, { status: 409 })
    }
    const refused = await answer({ status: 'approved', approved_at: new Date().toISOString(), approved_by: user.email })
    if (refused) return refused

    // Email affiliate
    const affiliateEmail = (payout.affiliate_profiles as any).email
    if (affiliateEmail) {
      await logIfRejected('api/partners/payout:233', getResend().emails.send({
        from: 'SocialMate Partners <hello@socialmate.studio>',
        replyTo: REPLY_TO,
        to: affiliateEmail,
        subject: 'Your payout has been approved!',
        html: payoutApprovedEmail({ email: affiliateEmail, amountCents: payout.amount_cents }),
      }))
    }

  } else if (action === 'reject') {
    const refused = await answer({ status: 'rejected', rejected_at: new Date().toISOString() })
    if (refused) return refused

  } else if (action === 'not_sent') {
    // Approved, but the money could not go out: it goes back on their balance.
    const refused = await answer({ status: 'rejected', rejected_at: new Date().toISOString(), rejection_reason: 'Approved, then not sent' }, 'approved')
    if (refused) return refused

  } else if (action === 'sent') {
    const reference = String(typed ?? '').trim()
    if (reference.length < 4 || reference.length > 200) {
      return NextResponse.json({ error: 'Enter the Stripe transfer ID (it starts with tr_), or how and where you sent it.' }, { status: 400 })
    }
    const column = isStripeTransfer(reference) ? 'stripe_transfer_id' : 'notes'
    const { data: used, error: usedErr } = await db.from('affiliate_payouts').select('id').eq(column, reference).neq('id', id).limit(1)
    if (usedErr) return NextResponse.json({ error: usedErr.message }, { status: 500 })
    if (used?.length) return NextResponse.json({ error: 'That transfer is already recorded for another payout.' }, { status: 409 })
    if (column === 'stripe_transfer_id') {
      let problem: string | null
      try {
        problem = await transferProblem(stripe, reference, payout.amount_cents, [payout.stripe_account_id, (payout.affiliate_profiles as any).stripe_account_id])
      } catch (err) {
        console.error('[partners/payout] not marked as sent, Stripe could not be asked:', err)
        return NextResponse.json({ error: "Couldn't check that transfer with Stripe. Nothing was recorded. Try again in a minute." }, { status: 503 })
      }
      if (problem) return NextResponse.json({ error: `${problem} Nothing was recorded.` }, { status: 409 })
    }
    const refused = await answer({ status: 'paid', paid_at: new Date().toISOString(), [column]: reference }, 'approved')
    if (refused) return refused

    const affiliateEmail = (payout.affiliate_profiles as any).email
    if (affiliateEmail) {
      await logIfRejected('api/partners/payout:sent', getResend().emails.send({
        from: 'SocialMate Partners <hello@socialmate.studio>',
        replyTo: REPLY_TO,
        to: affiliateEmail,
        subject: 'Your payout was sent',
        html: payoutSentEmail({ amountCents: payout.amount_cents, reference }),
      }))
    }

  } else {
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  }

  return NextResponse.json({ success: true })
}
