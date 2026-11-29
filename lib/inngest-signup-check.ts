import { inngest } from '@/lib/inngest'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { sendMailOrThrow } from '@/lib/mail'
import { isInternalEmail } from '@/lib/internal-accounts'
import { classifySignups, signupCheckCandidates, signupCheckEmail, type SignupCheckUser } from '@/lib/signup-check'

// Same inbox as the delivery check and adminHealthAlert.
const ADMIN_TO = 'socialmatehq@gmail.com'
const PER_PAGE = 1000
const ID_BATCH = 100

/**
 * Daily: every outside account that could first be signed in to during the
 * previous day should have a `funnel_signup_completed` event. Emails the admin
 * only when one doesn't (lib/signup-check.ts says why this exists). About 30
 * runs a month, one or two steps each.
 *
 * Throws when a read fails, so a broken run shows as failed in Inngest rather
 * than looking like a day where every signup was recorded.
 */
export const dailySignupCheck = inngest.createFunction(
  { id: 'daily-signup-check', name: 'Daily signup check', retries: 1 },
  { cron: '15 10 * * *' },
  async ({ step }) => {
    // Returns ids, providers and times only: Inngest stores what a step
    // returns, and no email address belongs there.
    const result = await step.run('diff-signups', async () => {
      const db = getSupabaseAdmin()
      const now = Date.now()
      const users: SignupCheckUser[] = []
      for (let page = 1; ; page++) {
        const { data, error } = await db.auth.admin.listUsers({ page, perPage: PER_PAGE })
        if (error) throw new Error(`auth users read failed: ${error.message}`)
        for (const u of data.users) {
          users.push({
            id: u.id,
            email: u.email ?? null,
            created_at: u.created_at,
            email_confirmed_at: u.email_confirmed_at ?? null,
            last_sign_in_at: u.last_sign_in_at ?? null,
            app_metadata: { provider: typeof u.app_metadata?.provider === 'string' ? u.app_metadata.provider : undefined },
          })
        }
        if (data.users.length < PER_PAGE) break
      }

      const candidates = signupCheckCandidates(users, isInternalEmail, now)
      const recorded = new Set<string>()
      // In batches, so a launch-day spike can't make one request URL too long.
      for (let i = 0; i < candidates.length; i += ID_BATCH) {
        const { data, error } = await db
          .from('usage_events')
          .select('user_id')
          .eq('event_type', 'funnel_signup_completed')
          .in('user_id', candidates.slice(i, i + ID_BATCH).map(u => u.id))
        if (error) throw new Error(`signup events read failed: ${error.message}`)
        for (const row of data ?? []) if (row.user_id) recorded.add(row.user_id)
      }
      return classifySignups(candidates, recorded, now)
    })

    const mail = signupCheckEmail(result, process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio')
    if (mail) {
      await step.run('alert-admin', async () => {
        await sendMailOrThrow({ to: ADMIN_TO, subject: mail.subject, html: mail.html })
      })
    }

    return {
      window: result.window,
      checked: result.checked,
      recorded: result.recorded,
      notRecorded: result.notRecorded.length,
      neverSignedIn: result.neverSignedIn.length,
    }
  },
)
