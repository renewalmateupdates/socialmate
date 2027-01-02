export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { affiliateDeclineBummerEmail } from '@/lib/emails/affiliateEmails'
import { REPLY_TO, logIfRejected } from '@/lib/mail'

function getResend() { return new Resend(process.env.RESEND_API_KEY!) }

function getAdminSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'

// ── GET: is this invite still good? POST: decline it ────────────────────
//
// The email's "No thanks" was a plain link that declined when it was opened, and
// mail scanners open links. It goes to a page with a button now.

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const token  = searchParams.get('token')
  const action = searchParams.get('action')

  if (!token) return NextResponse.json({ error: 'Missing token' }, { status: 400 })

  const db = getAdminSupabase()

  const { data: invite } = await db
    .from('affiliate_invites')
    .select('id, email, status, expires_at')
    .eq('token', token)
    .maybeSingle()

  if (!invite) return NextResponse.json({ valid: false, reason: 'not_found' })

  const expired = new Date(invite.expires_at) < new Date()

  // Just checking validity
  if (action === 'check') {
    return NextResponse.json({
      valid: invite.status === 'pending' && !expired,
      email: invite.email,
      reason: expired ? 'expired' : invite.status !== 'pending' ? invite.status : null,
    })
  }

  // Emails sent before Jan 1, 2027 still point here.
  if (action === 'decline') return NextResponse.redirect(new URL(`/partners/declined?token=${encodeURIComponent(token)}`, appUrl))

  return NextResponse.json({ valid: invite.status === 'pending' && !expired, email: invite.email })
}

export async function POST(req: NextRequest) {
  const { token } = await req.json().catch(() => ({}))
  if (typeof token !== 'string' || !token) return NextResponse.json({ error: 'Missing token' }, { status: 400 })

  const db = getAdminSupabase()
  // Only while it is still waiting, so one press sends one email.
  const { data: declined, error } = await db
    .from('affiliate_invites')
    .update({ status: 'declined', responded_at: new Date().toISOString() })
    .eq('token', token)
    .eq('status', 'pending')
    .select('email')
  if (error) return NextResponse.json({ error: 'That did not go through. Please try again.' }, { status: 500 })

  for (const invite of declined ?? []) {

    await logIfRejected('api/partners/invite-respond:62', getResend().emails.send({
      from: 'SocialMate Partners <hello@socialmate.studio>',
      replyTo: REPLY_TO,
      to: invite.email,
      subject: 'No worries — door is always open',
      html: affiliateDeclineBummerEmail({ email: invite.email }),
    }))

  }
  return NextResponse.json({ success: true })
}
