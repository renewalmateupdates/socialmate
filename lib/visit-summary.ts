import { easternDay, lastEasternDays } from '@/lib/admin-pulse'
import { VITALS, type Speed, type View, type Vital } from '@/lib/visits'

/** What /admin/analytics and /admin/speed show, worked out from the rows app/api/visit writes. */
export interface Row<T> { created_at: string; metadata: T }
export interface Tally { name: string; count: number }
export interface Point { at: string; visitors: number; views: number }

const HOUR = 3_600_000
const LONGEST_LIST = 60

/** People per name, biggest first. A person counts once under each name. */
function tally(rows: Row<View>[], name: (v: View) => string | null | undefined): Tally[] {
  const by = new Map<string, Set<string>>()
  for (const { metadata: m } of rows) {
    const n = name(m)
    if (!n) continue
    if (!by.has(n)) by.set(n, new Set())
    by.get(n)!.add(m.v)
  }
  return Array.from(by, ([n, people]) => ({ name: n, count: people.size }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, LONGEST_LIST)
}

function headline(rows: Row<View>[]) {
  const views = new Map<string, number>()
  for (const { metadata: m } of rows) views.set(m.v, (views.get(m.v) ?? 0) + 1)
  const once = Array.from(views.values()).filter(n => n === 1).length
  return { visitors: views.size, views: rows.length, bounce: views.size ? Math.round((once / views.size) * 100) : null }
}

/** `days` 1 is the last 24 hours by the hour. Anything longer is Eastern days, today included. */
export function visitSummary(rows: Row<View>[], before: Row<View>[] | null, days: number, now: number) {
  const slot = (iso: string) => (days === 1 ? new Date(Math.floor(Date.parse(iso) / HOUR) * HOUR).toISOString() : easternDay(iso))
  const slots = days === 1
    ? Array.from({ length: 24 }, (_, i) => new Date((Math.floor(now / HOUR) - 23 + i) * HOUR).toISOString())
    : lastEasternDays(days, now)
  const bySlot = new Map(slots.map(s => [s, { views: 0, people: new Set<string>() }]))
  for (const r of rows) {
    const s = bySlot.get(slot(r.created_at))
    if (s) { s.views++; s.people.add(r.metadata.v) }
  }
  const known = new Set(rows.filter(r => r.metadata.from).map(r => r.metadata.v))
  const recent = rows.filter(r => Date.parse(r.created_at) > now - 30 * 60_000)
  return {
    ...headline(rows),
    before: before && headline(before),
    series: Array.from(bySlot, ([at, s]): Point => ({ at, visitors: s.people.size, views: s.views })),
    now: {
      online: new Set(rows.filter(r => Date.parse(r.created_at) > now - 5 * 60_000).map(r => r.metadata.v)).size,
      halfHour: new Set(recent.map(r => r.metadata.v)).size,
      pages: tally(recent, m => m.path).slice(0, 8),
    },
    pages: tally(rows, m => m.path),
    sources: tally(rows, m => m.from ?? (known.has(m.v) ? null : 'Typed in, or not said')),
    countries: tally(rows, m => m.country ?? 'Unknown'),
    devices: tally(rows, m => m.device),
    browsers: tally(rows, m => m.browser),
    systems: tally(rows, m => m.os),
  }
}

/** Google's own lines for each number: at or under the first is good, over the second is poor. */
export const LINES: Record<Vital, [number, number]> = { ttfb: [800, 1800], fcp: [1800, 3000], lcp: [2500, 4000], inp: [200, 500], cls: [0.1, 0.25] }
export type Grade = 'good' | 'fair' | 'poor'
export const gradeOf = (k: Vital, n: number): Grade => (n <= LINES[k][0] ? 'good' : n <= LINES[k][1] ? 'fair' : 'poor')

/** The number three out of four visits were at or under. */
export function p75(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.ceil(sorted.length * 0.75) - 1]
}

const CORE: Vital[] = ['lcp', 'inp', 'cls']
const WORST: Grade[] = ['good', 'fair', 'poor']

function vitals(rows: Speed[]) {
  return Object.fromEntries(VITALS.map(k => {
    const values = rows.map(r => r[k]).filter((n): n is number => typeof n === 'number')
    const n = p75(values)
    const share = (g: Grade) => (values.length ? Math.round((values.filter(v => gradeOf(k, v) === g).length / values.length) * 100) : 0)
    return [k, { p75: n, grade: n === null ? null : gradeOf(k, n), visits: values.length, good: share('good'), poor: share('poor') }]
  })) as Record<Vital, { p75: number | null; grade: Grade | null; visits: number; good: number; poor: number }>
}

export function speedSummary(rows: Row<Speed>[], days: number, now: number) {
  const bySlot = new Map(lastEasternDays(Math.max(days, 2), now).map(d => [d, [] as number[]]))
  const byPage = new Map<string, Speed[]>()
  for (const r of rows) {
    const m = r.metadata
    if (typeof m.lcp === 'number') bySlot.get(easternDay(r.created_at))?.push(m.lcp)
    if (!byPage.has(m.path)) byPage.set(m.path, [])
    byPage.get(m.path)!.push(m)
  }
  const pages = Array.from(byPage, ([path, all]) => {
    const v = vitals(all)
    const grades = CORE.map(k => v[k].grade).filter((g): g is Grade => g !== null)
    return {
      path, visits: all.length, lcp: v.lcp.p75, inp: v.inp.p75, cls: v.cls.p75, ttfb: v.ttfb.p75,
      grade: grades.length ? grades.reduce((a, b) => (WORST.indexOf(b) > WORST.indexOf(a) ? b : a)) : null,
    }
  }).sort((a, b) => b.visits - a.visits || a.path.localeCompare(b.path)).slice(0, LONGEST_LIST)
  return { visits: rows.length, vitals: vitals(rows.map(r => r.metadata)), series: Array.from(bySlot, ([at, all]) => ({ at, lcp: p75(all), visits: all.length })), pages }
}
export type VisitSummary = ReturnType<typeof visitSummary>
export type SpeedSummary = ReturnType<typeof speedSummary>
