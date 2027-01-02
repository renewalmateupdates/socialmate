export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { Resend } from 'resend'
import { w9AlertEmail } from '@/lib/emails/affiliateEmails'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { partnerMoney } from '@/lib/affiliate-balance'
import { needsTaxForm } from '@/lib/partner-payouts'

function getResend() { return new Resend(process.env.RESEND_API_KEY!) }

// Alert schedule: days 1, 14, 30, 45, 55, 59 after withholding starts
const ALERT_DAYS = [1, 14, 30, 45, 55, 59] as const

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const db = getSupabaseAdmin()
  const now = new Date()

  // What they earned, from the ledger. This read two columns nothing has written
  // since Dec 24, 2026, so nobody was ever asked for a form.
  const { data: partners, error: readError } = await db
    .from('affiliate_profiles')
    .select('id, email, w9_required, w9_withholding_started_at, w9_forfeiture_deadline')
    .eq('w9_submitted', false)
  if (readError) {
    console.error('[w9] partners not read:', readError.message)
    return NextResponse.json({ error: 'partners not read' }, { status: 500 })
  }
  let money: Awaited<ReturnType<typeof partnerMoney>>
  try {
    money = await partnerMoney(db, (partners ?? []).map(p => p.id))
  } catch (err) {
    console.error('[w9] earnings not read:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'earnings not read' }, { status: 500 })
  }

  let flagged = 0
  let alertsSent = 0
  for (const affiliate of partners ?? []) {
    const m = money(affiliate.id)
    if (!affiliate.w9_required) {
      if (!needsTaxForm(m.earnedCents, false)) continue
      const { error } = await db.from('affiliate_profiles').update({
        w9_required:               true,
        w9_withholding_started_at: now.toISOString(),
        w9_forfeiture_deadline:    new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000).toISOString(),
      }).eq('id', affiliate.id)
      if (error) console.error('[w9] not marked:', error.message)
      else flagged++
      continue
    }
    if (!affiliate.w9_withholding_started_at) continue

    const startedAt  = new Date(affiliate.w9_withholding_started_at)
    const daysPassed = Math.floor((now.getTime() - startedAt.getTime()) / (1000 * 60 * 60 * 24))
    const deadline   = affiliate.w9_forfeiture_deadline ?? ''

    // After the last reminder the money waits. Nothing here takes it: that is a
    // decision about someone's earnings, and a person makes it.
    if (daysPassed >= 60) continue

    // Check each alert day
    for (const alertDay of [...ALERT_DAYS].reverse()) {
      if (daysPassed < alertDay) continue

      // Check if already sent this alert
      const { data: existingAlert } = await db
        .from('affiliate_notifications')
        .select('id')
        .eq('affiliate_id', affiliate.id)
        .eq('type', `w9_day${alertDay}`)
        .maybeSingle()

      // The newest one due was sent, so the older ones no longer matter.
      if (existingAlert) break

      // Send email
      try {
        await logIfRejected('api/cron/w9-withholding-alerts:96', getResend().emails.send({
          from: 'SocialMate Partners <hello@socialmate.studio>',
          replyTo: REPLY_TO,
          to: affiliate.email,
          subject: `⚠️ W-9 Required — Day ${alertDay} of 60 — Action needed`,
          html: w9AlertEmail({
            email:              affiliate.email,
            dayNumber:          alertDay,
            deadlineDate:       deadline,
            withheldAmountCents: m.earnedCents - m.paidOutCents,
          }),
        }))
      } catch (err) {
        console.error(`Failed to send W-9 day ${alertDay} alert to ${affiliate.email}:`, err)
        continue
      }

      // Record notification sent
      await db.from('affiliate_notifications').insert({
        affiliate_id: affiliate.id,
        type:         `w9_day${alertDay}`,
        subject:      `W-9 reminder — day ${alertDay} of 60`,
        metadata:     { day: alertDay },
      })

      alertsSent++
      break // Only send the most recent alert per run
    }
  }

  return NextResponse.json({
    success: true,
    newly_flagged: flagged,
    alerts_sent: alertsSent,
    run_at: now.toISOString(),
  })
}
