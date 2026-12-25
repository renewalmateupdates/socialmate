import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Proof that a quiet job ran.
 *
 * Some daily jobs email only when something is wrong, so a dead job and a clean
 * day look the same from the inbox. Such a job writes one row as its last step,
 * and the admin's status light says so when that row is late.
 *
 * The rows are usage_events owned by the admin account (user_id is required),
 * which every count of customers already leaves out.
 */
export const JOB_RAN_EVENT = 'job_ran'

export interface WatchedJob {
  id: string
  label: string
  everyHours: number
  /** The first run that writes a heartbeat. Until it is due, silence is expected. */
  firstRun: string
}

export const WATCHED_JOBS: WatchedJob[] = [
  { id: 'daily-signup-check', label: 'Daily signup check', everyHours: 24, firstRun: '2026-12-23T10:15:00Z' },
  { id: 'partner-commission-check', label: 'Partner commission check', everyHours: 24, firstRun: '2027-01-08T09:45:00Z' },
]

/**
 * Not on our server but on Joshua's PC (docs/BACKUPS.md), which is off some days,
 * so it has three days before anyone is told.
 */
export const BACKUP_JOB: WatchedJob = { id: 'database-backup', label: 'Database backup', everyHours: 72, firstRun: '2027-01-05T18:00:00Z' }

/** Room for a late start and one retry. */
const LATE_AFTER_HOURS = 3

/** Has a job missed its turn? `lastRan` null means no heartbeat has ever been written. */
export function isLate(job: WatchedJob, lastRan: string | null, now: number): boolean {
  const due = lastRan ? Date.parse(lastRan) + job.everyHours * 3_600_000 : Date.parse(job.firstRun)
  return now > due + LATE_AFTER_HOURS * 3_600_000
}

/** Throws when the row can't be written, so the run is retried and then shows as failed. */
export async function recordJobRan(db: SupabaseClient, ownerId: string, job: string, details: Record<string, number> = {}): Promise<void> {
  const { error } = await db.from('usage_events').insert({ user_id: ownerId, event_type: JOB_RAN_EVENT, metadata: { job, ...details } })
  if (error) throw new Error(`heartbeat for ${job} not written: ${error.message}`)
}

/** The watched jobs that are late, with when each last ran. */
export async function lateJobs(db: SupabaseClient, now: number = Date.now()): Promise<{ label: string; lastRan: string | null }[]> {
  const rows = await Promise.all([...WATCHED_JOBS, BACKUP_JOB].map(async job => {
    const { data, error } = await db.from('usage_events').select('created_at')
      .eq('event_type', JOB_RAN_EVENT).eq('metadata->>job', job.id)
      .order('created_at', { ascending: false }).limit(1)
    if (error) throw new Error(`job heartbeats: ${error.message}`)
    const lastRan: string | null = data?.[0]?.created_at ?? null
    return { label: job.label, lastRan, late: isLate(job, lastRan, now) }
  }))
  return rows.filter(r => r.late).map(({ label, lastRan }) => ({ label, lastRan }))
}

/**
 * The email for a missed run, or null when every job is on time. Sent by
 * /api/cron/job-watch, which Vercel starts: the jobs themselves run on Inngest,
 * and a light on /admin only helps on a day someone opens it.
 */
export function lateJobsEmail(late: { label: string; lastRan: string | null }[], appUrl: string): { subject: string; html: string } | null {
  if (late.length === 0) return null
  const lines = late.map(j => `<li><strong>${j.label}</strong>: ${j.lastRan ? `last ran ${new Date(j.lastRan).toUTCString()}` : 'has never run'}</li>`).join('')
  return {
    subject: late.length === 1 ? `${late[0].label} did not run` : `${late.length} daily jobs did not run`,
    html: `<p>A job that only emails when something is wrong has gone quiet, so no email from it does not mean all is well.</p><ul>${lines}</ul><p>Look at its runs in Inngest first, then at <a href="${appUrl}/admin">the admin page</a>. This repeats every day until it runs again.</p>`,
  }
}
