import type { SupabaseClient } from '@supabase/supabase-js'
import { adminAccountId } from '@/lib/admin-account'
import { EMAILS_PER_DAY, EMAILS_PER_MONTH, emailsUsed } from '@/lib/email-quota'
import { HOST_FREE_DOLLARS, hostDollars } from '@/lib/host-use'
import { selectAll } from '@/lib/supabase-paging'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { YOUTUBE_UPLOAD_EVENT } from '@/lib/youtube-limits'

/**
 * How much of each free allowance is used, and a word before one runs out (Dec 25, 2026).
 *
 * SocialMate runs on free plans, and most of them stop at their limit instead of billing:
 * no emails, no jobs, a database that refuses every request. The admin's Costs page shows
 * these, and /api/cron/job-watch reads them once a day and emails at 50, 75, 90 and 100%.
 *
 * Not here, because no key of ours can read them: Vercel's bill, and Supabase's traffic
 * out and logs. The Costs page links to them. What we pay for is in lib/paid-costs.ts.
 */
export type Allowance = {
  id: string
  name: string
  /** null when it could not be read. */
  used: number | null
  /** What is there today, for a limit that is on the average over a month. */
  now?: number
  limit: number
  unit: string
  /** When it starts again. "none" is a stock, like files, that only grows. */
  renews: 'day' | 'month' | 'none'
  /** What happens at the end of it. */
  ends: string
  /** Where the number comes from. */
  from: string
}

export const LEVELS = [50, 75, 90, 100] as const
export const COST_READING_EVENT = 'cost_reading'
export const COST_ALERT_EVENT = 'cost_alert'

/** Inngest can't be asked how many runs were used, so one call in this many leaves a mark. */
export const RUN_SAMPLE = 25
export const JOB_RUN_EVENT = 'job_run_sample'

/** X has no free allowance. This is our own line for the month, in dollars, to be told at. */
export const X_MONTHLY_LINE = 10
/** X's price list, Dec 23, 2026: https://docs.x.com/x-api/getting-started/pricing */
export const X_POST_PRICE = { plain: 0.015, withLink: 0.2 }

export const percentOf = (a: Pick<Allowance, 'used' | 'limit'>) => (a.used === null ? null : (a.used / a.limit) * 100)

/** The highest level an allowance has reached, or null below the first. */
export function levelOf(a: Pick<Allowance, 'used' | 'limit'>): number | null {
  const percent = percentOf(a)
  return percent === null ? null : LEVELS.filter(level => percent >= level).at(-1) ?? null
}

// ─── Reading them ─────────────────────────────────────────────────────────────

const LINK = /https?:\/\/|\b[a-z0-9-]+\.(com|studio|co|io|net|org|gg|tv|app|dev|me|ly)\b/i
const MB = 1024 * 1024

/** What X charged for the posts that reached it this month, by whether they held a link. */
export function xDollars(posts: { content: string | null; platform_post_ids: Record<string, unknown> | null }[]): number {
  return posts.reduce((sum, p) => {
    const id = p.platform_post_ids?.twitter ?? p.platform_post_ids?.x
    if (!id || String(id).startsWith('error')) return sum
    return sum + (LINK.test(p.content ?? '') ? X_POST_PRICE.withLink : X_POST_PRICE.plain)
  }, 0)
}

/** The one line of Supabase's own metrics that starts with `name`. */
export function metric(text: string, name: string): number | null {
  const value = Number(text.match(new RegExp(`^${name}(?:\\{[^}]*\\})? ([0-9.e+-]+)$`, 'm'))?.[1])
  return Number.isFinite(value) ? value : null
}

async function databaseMetrics(): Promise<string> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/customer/v1/privileged/metrics`, {
    headers: { Authorization: `Basic ${Buffer.from(`service_role:${process.env.SUPABASE_SERVICE_ROLE_KEY}`).toString('base64')}` },
    signal: AbortSignal.timeout(15_000), cache: 'no-store',
  })
  if (!res.ok) throw new Error(`metrics answered ${res.status}`)
  return res.text()
}

/** Every stored file's size, folder by folder: storage has no total to ask for. */
async function storedMb(db: SupabaseClient): Promise<number> {
  const { data: buckets, error } = await db.storage.listBuckets()
  if (error) throw new Error(error.message)
  let bytes = 0
  for (const { name } of buckets) {
    let folders = ['']
    while (folders.length) {
      const next: string[] = []
      const batch = folders.splice(0, 20)
      await Promise.all(batch.map(async folder => {
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await db.storage.from(name).list(folder, { limit: 1000, offset })
          if (error) throw new Error(error.message)
          for (const f of data) {
            if (f.id) bytes += Number(f.metadata?.size ?? 0)
            else next.push(folder ? `${folder}/${f.name}` : f.name)
          }
          if (data.length < 1000) return
        }
      }))
      folders = folders.concat(next)
    }
  }
  return bytes / MB
}

/** The day of the month Supabase starts counting again, from its Usage page. */
const SUPABASE_MONTH_DAY = 26

export function supabaseMonth(now: Date): { start: number; end: number } {
  const back = now.getUTCDate() < SUPABASE_MONTH_DAY ? 1 : 0
  const at = (month: number) => Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back + month, SUPABASE_MONTH_DAY)
  return { start: at(0), end: at(1) }
}

/**
 * What the month's average comes to if nothing changes from here. Supabase holds stored files
 * to the average and not to today's size, so 1.7 GB is fine for some days and too much for all
 * of them, and clearing files late in the month helps less than clearing them early.
 */
export function averageOverMonth(today: number, readings: { created_at: string; size: number }[], now: Date): number {
  const { start, end } = supabaseMonth(now)
  let from = start, size = readings[0]?.size ?? today, sum = 0
  for (const r of readings) {
    const at = Math.max(Date.parse(r.created_at), start)
    sum += size * (at - from)
    from = at
    size = r.size
  }
  return (sum + size * (now.getTime() - from) + today * (end - now.getTime())) / (end - start)
}

/** Stored files today, and the average the month is heading for, from the readings the daily check keeps. */
async function filesOverMonth(db: SupabaseClient, now: Date): Promise<{ today: number; average: number }> {
  const today = await storedMb(db)
  const { data, error } = await db.from('usage_events').select('created_at, metadata').eq('event_type', COST_READING_EVENT)
    .gte('created_at', new Date(supabaseMonth(now).start - 2 * 86_400_000).toISOString()).order('created_at', { ascending: true }).limit(1000)
  if (error) throw new Error(error.message)
  const readings = (data ?? []).flatMap(r => {
    const size = Number(r.metadata?.files_now ?? r.metadata?.files ?? NaN)
    return Number.isFinite(size) ? [{ created_at: r.created_at as string, size }] : []
  })
  return { today, average: averageOverMonth(today, readings, now) }
}

const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()

/** Every allowance. One that can't be read comes back as null and never hides the rest. */
export async function readAllowances(db: SupabaseClient, now: Date = new Date()): Promise<Allowance[]> {
  const read = async <T>(name: string, get: () => PromiseLike<T>): Promise<T | null> => {
    try { return await get() } catch (err) {
      console.warn(`[costs] ${name} not read:`, err instanceof Error ? err.message : err)
      return null
    }
  }
  const count = (type: string, since: string, owner?: string) => async () => {
    let q = db.from('usage_events').select('id', { count: 'exact', head: true }).eq('event_type', type).gte('created_at', since)
    if (owner) q = q.eq('user_id', owner)
    const { count, error } = await q
    if (error) throw new Error(error.message)
    return count ?? 0
  }
  const admin = await read('admin account', () => adminAccountId(db))
  const onRailway = Boolean(process.env.RAILWAY_PROJECT_ID)
  const [metrics, files, emails, samples, uploads, x, server] = await Promise.all([
    read('database', databaseMetrics),
    read('files', () => filesOverMonth(db, now)),
    read('emails', () => emailsUsed(db, now)),
    admin ? read('jobs', count(JOB_RUN_EVENT, monthStart(now), admin)) : null,
    read('YouTube uploads', count(YOUTUBE_UPLOAD_EVENT, new Date(now.getTime() - 86_400_000).toISOString())),
    read('X posts', async () => xDollars(await selectAll('posts (X this month)', () => db.from('posts')
      .select('id, content, platform_post_ids').contains('platforms', ['twitter']).gte('published_at', monthStart(now)).order('id')))),
    onRailway ? read('server', () => hostDollars(db, now)) : null,
  ])
  const from = { supabase: 'Supabase, read just now', resend: 'Resend\u2019s own count, from the last email sent' }
  return [
    {
      id: 'emails-day', name: 'Emails in a day', used: emails?.peak ?? null, limit: EMAILS_PER_DAY, unit: 'emails', renews: 'day', from: `${from.resend}. The most in the last 24 hours`,
      ends: 'Resend refuses every email until midnight UTC, sign-up confirmations and password resets too. "Your post is live" emails stop at 80 to leave room.',
    },
    {
      id: 'emails-month', name: 'Emails this month', used: emails?.month ?? null, limit: EMAILS_PER_MONTH, unit: 'emails', renews: 'month', from: from.resend,
      ends: 'Resend refuses every email until the month turns.',
    },
    {
      id: 'files', name: 'Stored files, the month\u2019s average', used: files?.average ?? null, now: files?.today, limit: 1024, unit: 'MB', renews: 'month',
      from: files === null ? from.supabase : `${from.supabase}. ${number.format(files.today)} MB are there today, and this is what its month comes to if nothing changes`,
      ends: 'Supabase emails us and gives one grace period. After that it refuses every request until its next month, the database\u2019s too.',
    },
    {
      id: 'database', name: 'Database', used: metrics === null ? null : metric(metrics, 'pg_database_size_mb'), limit: 500, unit: 'MB', renews: 'none', from: `${from.supabase}. The limit is on the average over its month`,
      ends: 'Supabase emails us and gives one grace period. After that it refuses every request until its next month, so the whole app stops.',
    },
    {
      id: 'jobs', name: 'Background job runs', used: samples === null ? null : samples * RUN_SAMPLE, limit: 50_000, unit: 'runs', renews: 'month',
      from: `Estimated: about one run in ${RUN_SAMPLE} leaves a mark`,
      ends: 'Inngest pauses every job until the month turns. Scheduled posts would go out hours late.',
    },
    {
      id: 'youtube', name: 'YouTube uploads in a day', used: uploads, limit: 100, unit: 'videos', renews: 'day', from: 'Our own records, last 24 hours',
      ends: 'YouTube refuses uploads for everyone until midnight Pacific.',
    },
    {
      id: 'x', name: 'X posts this month', used: x, limit: X_MONTHLY_LINE, unit: 'dollars', renews: 'month', from: 'Our own records at X\u2019s prices',
      ends: 'Nothing. X has no free allowance and goes on charging. This line is ours, and the one that stops it is the spending limit in X\u2019s developer console.',
    },
    {
      id: 'accounts', name: 'Accounts', used: metrics === null ? null : metric(metrics, 'auth_users_user_count'), limit: 50_000, unit: 'people', renews: 'none', from: from.supabase,
      ends: 'Supabase counts only people who sign in during the month, so the real number is lower.',
    },
    ...(onRailway ? [{
      id: 'server', name: 'The server, last 31 days', used: server, limit: HOST_FREE_DOLLARS, unit: 'dollars', renews: 'month' as const, from: 'Read from the server every hour, at Railway\u2019s prices. Its Usage page has the exact number',
      ends: 'Railway stops the whole site until its month turns. It never bills. What to do then is in docs/RUN_ANYWHERE.md.',
    }] : []),
  ]
}

// ─── Telling the admin ────────────────────────────────────────────────────────

/**
 * What a level is told once in. A daily allowance reaching half is told once a month, or
 * the Sunday newsletter alone would send a word every week; 90% and past it, every day.
 */
export function periodOf(a: Pick<Allowance, 'renews'>, level: number, now: Date): string {
  return now.toISOString().slice(0, a.renews === 'day' && level >= 90 ? 10 : 7)
}

export type Told = { id: string; period: string; level: number }

/** The allowances that reached a level nobody has been told about yet. */
export function newlyReached(allowances: Allowance[], told: Told[], now: Date): { allowance: Allowance; level: number; period: string }[] {
  return allowances.flatMap(allowance => {
    const level = levelOf(allowance)
    if (level === null) return []
    const period = periodOf(allowance, level, now)
    return told.some(t => t.id === allowance.id && t.period === period && t.level >= level) ? [] : [{ allowance, level, period }]
  })
}

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
/** "67 of 100 emails", or null when there is no number. */
export function usedOf({ used, limit, unit }: Pick<Allowance, 'used' | 'limit' | 'unit'>): string | null {
  if (used === null) return null
  return unit === 'dollars' ? `$${used.toFixed(2)} of $${limit.toFixed(2)}` : `${number.format(used)} of ${number.format(limit)} ${unit}`
}

export function allowanceEmail(reached: { allowance: Allowance; level: number }[], appUrl: string): { subject: string; html: string } | null {
  if (reached.length === 0) return null
  const line = ({ allowance: a }: { allowance: Allowance }) =>
    `<li style="margin-bottom:12px"><strong>${a.name}: ${Math.floor(percentOf(a)!)}%</strong> (${usedOf(a)})<br>At the end of it: ${a.ends}</li>`
  const [first] = [...reached].sort((a, b) => percentOf(b.allowance)! - percentOf(a.allowance)!)
  return {
    subject: `${first.allowance.name}: ${Math.floor(percentOf(first.allowance)!)}% used${reached.length > 1 ? `, and ${reached.length - 1} more` : ''}`,
    html: `<p>These passed 50, 75, 90 or 100% since the last check.</p><ul>${reached.map(line).join('')}</ul><p>All of them are on <a href="${appUrl}/admin/costs">the Costs page</a>. Each level is told once a month. A daily one at 90% is told every day it happens.</p>`,
  }
}

/** The daily check: keeps today's readings, and returns the email to send, if any, with what to remember once it is sent. */
export async function checkAllowances(db: SupabaseClient, appUrl: string, now: Date = new Date()) {
  const owner = await adminAccountId(db)
  const allowances = await readAllowances(db, now)
  const kept = await db.from('usage_events').insert({
    user_id: owner, event_type: COST_READING_EVENT, metadata: Object.fromEntries(allowances.flatMap(a => [[a.id, a.used], ...(a.now === undefined ? [] : [[`${a.id}_now`, a.now]])] as [string, number | null][])
      .map(([id, n]) => [id, n === null ? null : Math.round(n * 100) / 100])),
  })
  if (kept.error) throw new Error(`today's readings not kept: ${kept.error.message}`)
  const { data, error } = await db.from('usage_events').select('metadata').eq('user_id', owner).eq('event_type', COST_ALERT_EVENT)
    .gte('created_at', monthStart(now)).limit(1000)
  if (error) throw new Error(`earlier alerts not read: ${error.message}`)
  const reached = newlyReached(allowances, (data ?? []).map(r => r.metadata as Told), now)
  return {
    mail: allowanceEmail(reached, appUrl),
    reached: reached.map(r => `${r.allowance.id} ${r.level}`),
    unread: allowances.filter(a => a.used === null).map(a => a.id),
    remember: async () => {
      const { error } = await db.from('usage_events').insert(reached.map(({ allowance, level, period }) => (
        { user_id: owner, event_type: COST_ALERT_EVENT, metadata: { id: allowance.id, level, period } })))
      if (error) throw new Error(`alerts not remembered: ${error.message}`)
    },
  }
}

/** Marks about one background job run in RUN_SAMPLE. Never holds a job up. */
export async function sampleJobRun(random: number = Math.random()): Promise<void> {
  if (random >= 1 / RUN_SAMPLE) return
  try {
    const db = getSupabaseAdmin()
    const { error } = await db.from('usage_events').insert({ user_id: await adminAccountId(db), event_type: JOB_RUN_EVENT, metadata: { stands_for: RUN_SAMPLE } })
    if (error) throw new Error(error.message)
  } catch (err) {
    console.warn('[costs] job run not counted:', err instanceof Error ? err.message : err)
  }
}
