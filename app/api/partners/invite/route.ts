export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { Resend } from 'resend'
import { affiliateInviteEmail } from '@/lib/emails/affiliateEmails'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { INVITE_CODE_EVENT } from '@/lib/partners'
import { getSignedInUser } from '@/lib/mfa'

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

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'

// ── POST — admin sends invite ─────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const { data: { user } } = await getAuthedUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const adminEmail = process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com'
  if (user.email !== adminEmail) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { email, code } = await req.json()
  if (!email?.trim()) return NextResponse.json({ error: 'Email required' }, { status: 400 })

  const db = getAdminSupabase()

  // Check if already an affiliate
  const { data: existing } = await db
    .from('affiliate_profiles')
    .select('id, status')
    .eq('email', email.trim().toLowerCase())
    .maybeSingle()

  if (existing && existing.status === 'active') {
    return NextResponse.json({ error: 'This email is already an active affiliate' }, { status: 409 })
  }

  // A code that becomes theirs when they finish signing up (lib/partners.ts).
  let couponId: string | null = null
  if (typeof code === 'string' && code.trim()) {
    const { data: coupon, error: couponError } = await db.from('coupons').select('id, affiliate_id').eq('code', code.trim().toUpperCase()).maybeSingle()
    if (couponError) return NextResponse.json({ error: couponError.message }, { status: 500 })
    if (!coupon || coupon.affiliate_id) return NextResponse.json({ error: coupon ? 'That code already belongs to a partner.' : 'There is no code with that name. Make it on /admin/coupons first.' }, { status: 400 })
    couponId = coupon.id
  }

  // Create or re-send invite
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  // Expire old pending invites for this email
  await db
    .from('affiliate_invites')
    .update({ status: 'expired' })
    .eq('email', email.trim().toLowerCase())
    .eq('status', 'pending')

  const { data: invite, error } = await db
    .from('affiliate_invites')
    .insert({
      email: email.trim().toLowerCase(),
      sent_by: user.email!,
      expires_at: expiresAt,
      status: 'pending',
    })
    .select('token')
    .single()

  if (error || !invite) {
    return NextResponse.json({ error: 'Failed to create invite' }, { status: 500 })
  }

  const acceptUrl  = `${appUrl}/partners?token=${invite.token}`
  const declineUrl = `${appUrl}/partners/declined?token=${invite.token}`

  if (couponId) {
    const { error: linkError } = await db.from('usage_events').insert({ user_id: user.id, event_type: INVITE_CODE_EVENT, metadata: { invite_token: invite.token, coupon_id: couponId } })
    if (linkError) return NextResponse.json({ error: `Nothing was sent: the code could not be kept with the invite (${linkError.message}).` }, { status: 500 })
  }

  const sent = await logIfRejected('api/partners/invite:95', getResend().emails.send({
    from: 'SocialMate Partners <hello@socialmate.studio>',
    replyTo: REPLY_TO,
    to: email.trim(),
    subject: `You're invited to the SocialMate Partner Program`,
    html: affiliateInviteEmail({ email: email.trim(), acceptUrl, declineUrl, expiresAt }),
  }))
  if (sent.error) return NextResponse.json({ error: `The invite email was refused: ${sent.error.message}` }, { status: 502 })

  return NextResponse.json({ success: true })
}
