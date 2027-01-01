/**
 * Each week's sign-ups, compared after the same amount of time (Dec 31, 2026).
 *
 * A Reddit commenter's point: a week-old group always looks worse than a month-old
 * one unless both are read at the same age, a first post planned for next Tuesday
 * is not a failure, and a queue emptying by itself is not a person coming back.
 * So every step is counted over the people who have had the time to reach it, and
 * scheduling, publishing and coming back are three numbers.
 *
 * Read from usage_events, not from posts: a scheduled post that failed or was
 * deleted later leaves the posts table, and counting by it turned 10 people into 7.
 *
 * Pure, so scripts/test-signup-groups.mjs can hold it.
 */

export const GROUP_WEEKS = 12
/** Connected, scheduled and published are read at this age. */
export const FIRST_DAYS = 7
/** Coming back means an action of their own after FIRST_DAYS and up to this age. */
export const RETURN_DAYS = 14

const DAY = 86_400_000

export const GROUP_EVENTS = [
  'funnel_signup_completed', 'funnel_connect_succeeded', 'funnel_post_scheduled',
  'funnel_post_published', 'funnel_tiktok_post_done',
] as const

export interface GroupEvent { user_id: string; event_type: string; metadata: Record<string, unknown> | null; created_at: string }

export interface SignupGroup {
  label: string
  signups: number
  /** Had FIRST_DAYS since signing up. Connected, scheduled and published are out of these. */
  ready: number
  connected: number
  scheduled: number
  published: number
  /** Had RETURN_DAYS since signing up. `returned` is out of these. */
  returnReady: number
  returned: number
}
export interface SignupWeek extends SignupGroup { sources: { label: string; signups: number }[] }
export interface SignupGroups { weeks: SignupWeek[]; sources: SignupGroup[] }

/** The person scheduled something. A scheduled post going out later is not this. */
export function isScheduling(e: GroupEvent): boolean {
  return e.event_type === 'funnel_post_scheduled'
    || (e.event_type === 'funnel_tiktok_post_done' && e.metadata?.mode === 'schedule')
}

/**
 * The person did it themselves: scheduled, or pressed Post now or Send to drafts.
 * Anything our jobs send carries a source (scheduled, retry, tiktok_studio) or the
 * mode scheduled_fire.
 */
export function isOwnAction(e: GroupEvent): boolean {
  if (isScheduling(e)) return true
  if (e.event_type === 'funnel_tiktok_post_done') return e.metadata?.mode === 'now' || e.metadata?.mode === 'drafts'
  return e.event_type === 'funnel_post_published' && !e.metadata?.source
}

export const NO_SOURCE = '(no referrer)'
export function sourceOf(metadata: Record<string, unknown> | null): string {
  const raw = String(metadata?.utm_source || metadata?.referrer_host || '').toLowerCase().replace(/^www\./, '')
  if (!raw) return NO_SOURCE
  if (/(^|\.)reddit(\.|$)/.test(raw)) return 'reddit'
  if (/(^|\.)google(\.|$)/.test(raw)) return 'google'
  if (/^chatgpt(\.com)?$/.test(raw)) return 'chatgpt'
  return raw
}

/** The Monday, in UTC, of the week a moment falls in. */
export function weekOf(at: number): string {
  const d = new Date(at)
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return new Date(monday).toISOString().slice(0, 10)
}

export function firstWeekStart(now: number): number {
  return Date.parse(weekOf(now)) - (GROUP_WEEKS - 1) * 7 * DAY
}

const empty = (label: string): SignupGroup =>
  ({ label, signups: 0, ready: 0, connected: 0, scheduled: 0, published: 0, returnReady: 0, returned: 0 })

export function groupSignups(
  people: { id: string; created_at: string }[],
  events: GroupEvent[],
  firstPublishedAt: Map<string, string>,
  now: number = Date.now(),
): SignupGroups {
  const byUser = new Map<string, GroupEvent[]>()
  for (const e of events) {
    const list = byUser.get(e.user_id)
    if (list) list.push(e)
    else byUser.set(e.user_id, [e])
  }

  // Every week is listed, an empty one too: a gap in the list would read as a good week.
  const start = firstWeekStart(now)
  const weeks = new Map<string, SignupGroup & { from: Map<string, number> }>()
  for (let i = 0; i < GROUP_WEEKS; i++) {
    const label = weekOf(start + i * 7 * DAY)
    weeks.set(label, { ...empty(label), from: new Map() })
  }
  const sources = new Map<string, SignupGroup>()

  for (const p of people) {
    const born = Date.parse(p.created_at)
    const week = weeks.get(weekOf(born))
    if (!week || born > now) continue
    const mine = byUser.get(p.id) ?? []
    const signup = mine.find(e => e.event_type === 'funnel_signup_completed')
    const source = signup ? sourceOf(signup.metadata) : '(not recorded)'
    const age = (e: GroupEvent) => (Date.parse(e.created_at) - born) / DAY

    const ready = now - born >= FIRST_DAYS * DAY
    const returnReady = now - born >= RETURN_DAYS * DAY
    const first = firstPublishedAt.get(p.id)
    const early = mine.filter(e => age(e) <= FIRST_DAYS)
    const connected = ready && early.some(e => e.event_type === 'funnel_connect_succeeded')
    const scheduled = ready && early.some(isScheduling)
    const published = ready && !!first && (Date.parse(first) - born) / DAY <= FIRST_DAYS
    const returned = returnReady && mine.some(e => isOwnAction(e) && age(e) > FIRST_DAYS && age(e) <= RETURN_DAYS)

    week.from.set(source, (week.from.get(source) ?? 0) + 1)
    const group = sources.get(source) ?? empty(source)
    sources.set(source, group)
    for (const g of [week, group]) {
      g.signups++
      if (ready) g.ready++
      if (connected) g.connected++
      if (scheduled) g.scheduled++
      if (published) g.published++
      if (returnReady) g.returnReady++
      if (returned) g.returned++
    }
  }

  return {
    weeks: Array.from(weeks.values()).reverse().map(({ from, ...g }) => ({
      ...g,
      sources: Array.from(from, ([label, signups]) => ({ label, signups })).sort((a, b) => b.signups - a.signups).slice(0, 3),
    })),
    sources: Array.from(sources.values()).sort((a, b) => b.signups - a.signups).slice(0, 8),
  }
}
