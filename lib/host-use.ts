import { readFile } from 'node:fs/promises'
import { hostname } from 'node:os'
import type { SupabaseClient } from '@supabase/supabase-js'
import { adminAccountId } from '@/lib/admin-account'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

/**
 * How much of its host's free amount our server has used (Dec 25, 2026).
 *
 * Railway's free plan covers $5 of use a month. It never bills, and it stops the site when
 * that is gone. It tells what is left only to a key we would have to keep, so once an hour
 * the server reads the counters Railway goes by and leaves a row. Their sum is on the Costs
 * page, and in the email at 50, 75, 90 and 100% (lib/allowances.ts).
 */
export const HOST_USE_EVENT = 'host_use'
export const HOST_FREE_DOLLARS = 5

/** https://railway.com/pricing, read Dec 25, 2026. */
const PRICE = { gbSecond: 0.00000386, cpuSecond: 0.00000772, gbSent: 0.05 }
const GB = 1e9
const DAY = 86_400_000

export type Reading = {
  /** The container. A new one starts its counters from zero. */
  machine: string
  at: number
  /** Seconds this server has run. */
  up: number
  /** Bytes held now. The other two only grow: seconds of processor time, bytes sent. */
  memory: number
  cpu: number
  sent: number
}

/** Bytes sent, from Linux's own table, without what the machine sent to itself. */
export function sentBytes(table: string): number {
  return table.split('\n').reduce((sum, line) => {
    const [name, numbers] = line.split(':')
    return numbers === undefined || name.trim() === 'lo' ? sum : sum + Number(numbers.trim().split(/\s+/)[8])
  }, 0)
}

/** The container's counters, or null where there are none, as on Vercel or a PC. */
export async function readMachine(now: number = Date.now()): Promise<Reading | null> {
  // Each name written out: from a list, the build can't tell which files are meant and packs the whole project.
  const [memory, cpu, net] = await Promise.all([
    readFile('/sys/fs/cgroup/memory.current', 'utf8').catch(() => ''),
    readFile('/sys/fs/cgroup/cpu.stat', 'utf8').catch(() => ''),
    readFile('/proc/net/dev', 'utf8').catch(() => ''),
  ])
  const reading = { machine: hostname(), at: now, up: process.uptime(), memory: Number(memory || NaN), cpu: Number(/^usage_usec (\d+)/m.exec(cpu)?.[1]) / 1e6, sent: net ? sentBytes(net) : NaN }
  return [reading.memory, reading.cpu, reading.sent].every(Number.isFinite) ? reading : null
}

/** What Railway charges for the time between two readings. */
export function dollarsBetween(last: Reading | null, now: Reading): number {
  const since = last ? (now.at - last.at) / 1000 : 0
  const same = last !== null && last.machine === now.machine && now.cpu >= last.cpu && now.sent >= last.sent
  // In a new container this server's own time counts, and what is left of the hour the one before it began.
  const seconds = same ? since : Math.min(last ? since : now.up, now.up + 3600)
  const cpu = now.cpu - (same ? last.cpu : 0), sent = now.sent - (same ? last.sent : 0)
  return Math.max(0, seconds) * (now.memory / GB) * PRICE.gbSecond + cpu * PRICE.cpuSecond + (sent / GB) * PRICE.gbSent
}

/** Leaves this hour's row. Returns what the hour came to, or null where there is nothing to read. */
export async function recordHostUse(db: SupabaseClient, read: () => Promise<Reading | null> = readMachine): Promise<number | null> {
  const now = await read()
  if (!now) return null
  const owner = await adminAccountId(db)
  const { data, error } = await db.from('usage_events').select('metadata').eq('user_id', owner).eq('event_type', HOST_USE_EVENT)
    .order('created_at', { ascending: false }).limit(1)
  if (error) throw new Error(`last reading not read: ${error.message}`)
  const dollars = dollarsBetween((data?.[0]?.metadata as Reading | undefined) ?? null, now)
  const kept = await db.from('usage_events').insert({ user_id: owner, event_type: HOST_USE_EVENT, metadata: { ...now, dollars } })
  if (kept.error) throw new Error(`reading not kept: ${kept.error.message}`)
  return dollars
}

/**
 * Dollars used in the last 31 days. Railway's month starts on a day of its own, so this is
 * never less than what it has counted. Null before the first reading.
 */
export async function hostDollars(db: SupabaseClient, now: Date = new Date()): Promise<number | null> {
  const owner = await adminAccountId(db)
  const rows = await selectAll<{ metadata: { dollars?: number } }>('server use', () => oldestFirst(db.from('usage_events')
    .select('id, created_at, metadata').eq('user_id', owner).eq('event_type', HOST_USE_EVENT).gte('created_at', new Date(now.getTime() - 31 * DAY).toISOString())))
  return rows.length ? rows.reduce((sum, r) => sum + (r.metadata.dollars ?? 0), 0) : null
}
