import { inngest } from '@/lib/inngest'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getStripe } from '@/lib/stripe'
import { sendMailOrThrow } from '@/lib/mail'
import { SUPPORT_EMAIL } from '@/lib/contact'
import { recordJobRan } from '@/lib/job-heartbeat'
import { cancelRefundedCommissions, DAILY_LOOK_BACK_DAYS } from '@/lib/partner-refunds'
import { commissionCheckEmail, recordCodeUses, recordMissedCommissions } from '@/lib/partner-commission-check'

/**
 * Daily: a payment by a referred customer that the webhook couldn't record is
 * recorded here, and the admin hears about it (lib/partner-commission-check.ts).
 * Then a commission whose payment was refunded or charged back is canceled
 * (lib/partner-refunds.ts). Silent on a normal day, so it leaves a heartbeat. Three
 * steps a run, about 120 a month against Inngest's 50,000, and no call to Stripe
 * until someone has a referral.
 */
export const partnerCommissionCheck = inngest.createFunction(
  { id: 'partner-commission-check', name: 'Partner commission check', retries: 2 },
  { cron: '45 9 * * *' },
  async ({ step }) => {
    const check = await step.run('record-missed', async () => {
      // First, because a payment counts only for someone's referral.
      await recordCodeUses(getSupabaseAdmin(), getStripe)
      return recordMissedCommissions(getSupabaseAdmin(), getStripe)
    })

    const mail = commissionCheckEmail(check, process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio')
    if (mail) await step.run('alert-admin', () => sendMailOrThrow({ to: SUPPORT_EMAIL, ...mail }))

    const refunds = await step.run('cancel-refunded', () => cancelRefundedCommissions(getSupabaseAdmin(), getStripe, { sinceDays: DAILY_LOOK_BACK_DAYS }))

    await step.run('heartbeat', async () => {
      const db = getSupabaseAdmin()
      const { data, error } = await db.from('profiles').select('id').eq('email', SUPPORT_EMAIL).limit(1)
      if (error || !data?.length) throw new Error(`admin account lookup failed: ${error?.message ?? 'no such profile'}`)
      await recordJobRan(db, data[0].id, 'partner-commission-check', {
        referrals: check.referrals, payments: check.payments, recorded_late: check.recordedLate.length, problems: check.problems.length,
        canceled: refunds.canceled.length, restored: refunds.restored.length,
      })
    })
    return { ...check, refunds }
  },
)
