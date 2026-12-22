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
]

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
  const rows = await Promise.all(WATCHED_JOBS.map(async job => {
    const { data, error } = await db.from('usage_events').select('created_at')
      .eq('event_type', JOB_RAN_EVENT).eq('metadata->>job', job.id)
      .order('created_at', { ascending: false }).limit(1)
    if (error) throw new Error(`job heartbeats: ${error.message}`)
    const lastRan: string | null = data?.[0]?.created_at ?? null
    return { label: job.label, lastRan, late: isLate(job, lastRan, now) }
  }))
  return rows.filter(r => r.late).map(({ label, lastRan }) => ({ label, lastRan }))
}
