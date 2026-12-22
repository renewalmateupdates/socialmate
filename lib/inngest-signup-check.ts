import { inngest } from '@/lib/inngest'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { sendMailOrThrow } from '@/lib/mail'
import { isInternalEmail } from '@/lib/internal-accounts'
import { recordJobRan } from '@/lib/job-heartbeat'
import {
  classifySignups,
  eventHasSource,
  followUpsFrom,
  signupCheckCandidates,
  signupCheckEmail,
  type SignupCheckUser,
  type SignupFollowUps,
  type SignupSettingsRow,
} from '@/lib/signup-check'

// Same inbox as the delivery check and adminHealthAlert.
const ADMIN_TO = 'socialmatehq@gmail.com'
const PER_PAGE = 1000
const ID_BATCH = 100

/**
 * Daily: every outside account that could first be signed in to during the
 * previous day should have a `funnel_signup_completed` event, and what the
 * first sign-in writes after it (the welcome flag, the saved source, a newsletter
 * opt-out). Emails the admin only when one doesn't (lib/signup-check.ts says
 * why this exists). About 30 runs a month, one or two steps each.
 *
 * Throws when a read fails, so a broken run shows as failed in Inngest rather
 * than looking like a day where every signup was recorded. Its last step writes
 * a heartbeat, so a job that stopped running shows on /admin (lib/job-heartbeat.ts).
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
            newsletter_choice: typeof u.user_metadata?.newsletter_opted_in === 'boolean' ? u.user_metadata.newsletter_opted_in : null,
          })
        }
        if (data.users.length < PER_PAGE) break
      }

      const candidates = signupCheckCandidates(users, isInternalEmail, now)
      // The candidates with a signup event, and whether that event names a source.
      // In batches, so a launch-day spike can't make one request URL too long.
      const sourceOnEvent = new Map<string, boolean>()
      for (let i = 0; i < candidates.length; i += ID_BATCH) {
        const { data, error } = await db
          .from('usage_events')
          .select('user_id, metadata')
          .eq('event_type', 'funnel_signup_completed')
          .in('user_id', candidates.slice(i, i + ID_BATCH).map(u => u.id))
        if (error) throw new Error(`signup events read failed: ${error.message}`)
        for (const row of data ?? []) {
          if (!row.user_id) continue
          sourceOnEvent.set(row.user_id, (sourceOnEvent.get(row.user_id) ?? false) || eventHasSource(row.metadata))
        }
      }

      // What each recorded signup's first sign-in left on user_settings. A
      // missing row reads as "nothing left behind".
      const recordedIds = Array.from(sourceOnEvent.keys())
      const settings = new Map<string, SignupSettingsRow>()
      for (let i = 0; i < recordedIds.length; i += ID_BATCH) {
        const { data, error } = await db
          .from('user_settings')
          .select('user_id, welcome_email_sent, iris_opt_in, signup_source, signup_medium, signup_campaign, signup_referrer')
          .in('user_id', recordedIds.slice(i, i + ID_BATCH))
        if (error) throw new Error(`user settings read failed: ${error.message}`)
        for (const row of data ?? []) settings.set(row.user_id, row)
      }
      const recorded = new Map<string, SignupFollowUps>()
      for (const id of recordedIds) recorded.set(id, followUpsFrom(sourceOnEvent.get(id) ?? false, settings.get(id)))
      return classifySignups(candidates, recorded, now)
    })

    const mail = signupCheckEmail(result, process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio')
    if (mail) {
      await step.run('alert-admin', async () => {
        await sendMailOrThrow({ to: ADMIN_TO, subject: mail.subject, html: mail.html })
      })
    }

    await step.run('heartbeat', async () => {
      const db = getSupabaseAdmin()
      const { data, error } = await db.from('profiles').select('id').eq('email', ADMIN_TO).limit(1)
      if (error || !data?.length) throw new Error(`admin account lookup failed: ${error?.message ?? 'no such profile'}`)
      await recordJobRan(db, data[0].id, 'daily-signup-check', {
        checked: result.checked, recorded: result.recorded, not_recorded: result.notRecorded.length,
      })
    })

    return {
      window: result.window,
      checked: result.checked,
      recorded: result.recorded,
      incomplete: result.incomplete.length,
      notRecorded: result.notRecorded.length,
      neverSignedIn: result.neverSignedIn.length,
    }
  },
)
