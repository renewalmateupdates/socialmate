import { addDays, localDayKey, weekday, zonedTimeToUtc } from './campaigns'
import { inWindow, localMinute, minutesOf } from './clock-window'
import { awaitingChannel, listPlatformNames, missingConnections, platformDisplayName, type ConnectionRow } from './connected-platforms'
import { accountPicksOf, matchPicks, type AccountRow } from './post-accounts'
import { PLATFORM_TEXT_LIMITS } from './post-length'
import { postMediaUrls } from './publish/post-inputs'
import { firstVideo } from './publish/video'
import { readySince, REMINDER } from './reminder-platform'
import { ANY_HOURS, USUAL_HOURS } from './usual-hours'
import { youtubeDescriptionProblem, youtubeDetailsOf, youtubeTitleProblem } from './youtube'

/**
 * Smart Queue: gives waiting drafts open times over the next two weeks (Pro)
 * or 30 days (Agency).
 *
 * The hours are the usual good ones for each platform, the same for everyone,
 * in the person's own time zone. They are not read from their results, so no
 * page may say they are. Until Dec 24, 2026 they were Eastern hours with a
 * fixed offset, whatever the person's zone, and every draft was given a time:
 * empty ones, ones with nothing connected, and two at once when a day was full.
 *
 * Pure: scripts/test-smart-queue.mjs runs it. The route that saves the answer
 * is app/api/posts/auto-schedule.
 */

// ── Which drafts can go out ──────────────────────────────────────────────────

export type SmartDraft = {
  id:          string
  content:     string | null
  platforms:   string[] | null
  media_urls?: string[] | null
  metadata?:   unknown
}

export type DraftChecks = {
  /** Platforms this workspace can post to, or null when that couldn't be read. */
  connected:          Set<string> | null
  rows:               ConnectionRow[]
  accountWorkspaceId: string | null
  /** The workspace's accounts, or null when they couldn't be read. */
  accounts:           AccountRow[] | null
}

/**
 * Why this draft can't be given a time, in a few words that fit after "stayed
 * in Drafts:", or null when it can. The same rules /api/posts/create applies,
 * so nothing here saves as Scheduled only to fail at its time.
 */
export function whyNotYet(draft: SmartDraft, checks: DraftChecks): string | null {
  const platforms = draft.platforms ?? []
  const content   = draft.content ?? ''
  if (!content.trim())        return 'nothing written'
  if (platforms.length === 0) return 'no platform picked'
  if (readySince({ status: 'draft', ...draft })) return 'an Instagram post waiting for you to post it'
  if (platforms.includes(REMINDER) && !postMediaUrls(draft.media_urls).length) return 'no picture for Instagram'
  if (platforms.includes('tiktok')) return 'TikTok videos go out from Video Studio'

  if (checks.connected) {
    const missing   = missingConnections(platforms, checks.connected)
    const noChannel = awaitingChannel(checks.rows, checks.accountWorkspaceId, missing)
    const nothing   = missing.filter(p => !noChannel.includes(p))
    if (nothing.length > 0)   return `no ${listPlatformNames(nothing)} account connected`
    if (noChannel.length > 0) return `no ${listPlatformNames(noChannel)} channel picked`
  }
  if (checks.accounts) {
    const { gone } = matchPicks(accountPicksOf(draft.metadata), checks.accounts)
    const lost = gone.filter(p => platforms.includes(p))
    if (lost.length > 0) return `the ${listPlatformNames(lost)} account it was for isn't connected`
  }

  const tooLong = platforms.filter(p => PLATFORM_TEXT_LIMITS[p] !== undefined && content.length > PLATFORM_TEXT_LIMITS[p])
  if (tooLong.length > 0) return `too long for ${listPlatformNames(tooLong)}`

  if (platforms.includes('youtube')) {
    if (!firstVideo(draft.media_urls)) return 'no video for YouTube'
    if (youtubeTitleProblem(platforms, youtubeDetailsOf(draft.metadata).title)) return "a title YouTube won't take"
    if (youtubeDescriptionProblem(platforms, content)) return `too long for ${platformDisplayName('youtube')}`
  }
  return null
}

export type LeftInDrafts = { why: string; count: number }

/** The reasons, most common first, each with how many drafts it kept back. */
export function groupReasons(reasons: string[]): LeftInDrafts[] {
  const counts = new Map<string, number>()
  for (const why of reasons) counts.set(why, (counts.get(why) ?? 0) + 1)
  return Array.from(counts, ([why, count]) => ({ why, count })).sort((a, b) => b.count - a.count)
}

// ── When they go out ─────────────────────────────────────────────────────────

export type TakenPost = { platforms: string[] | null; scheduled_at: string | null }

export type QueueTimes = {
  now:      Date
  timeZone: string
  /** Calendar days ahead, counted from tomorrow. Weekends are left open. */
  days:     number
  /** The person's posting window, 'HH:MM' (Settings, Scheduling). */
  start:    string | null | undefined
  end:      string | null | undefined
}

const CHAT = ['discord', 'telegram']
const unique = (list: number[]) => Array.from(new Set(list))

/** The minutes of the day this post may go out, best first. */
function candidateMinutes(platforms: string[], start: number, end: number): number[] {
  // A post going to a feed and a chat channel follows the feed's hours, as
  // "Use best time" in Compose does.
  const ordered = platforms.filter(p => !CHAT.includes(p)).concat(platforms.filter(p => CHAT.includes(p)))
  const usual = unique(ordered.flatMap(p => USUAL_HOURS[p] ?? ANY_HOURS)).map(h => h * 60).filter(m => inWindow(m, start, end))
  if (usual.length > 0) return usual
  // None of the usual hours is inside the person's window: use the window's own.
  const first = Math.ceil(start / 60) * 60
  const own = Array.from({ length: 24 }, (_, i) => (first + i * 60) % 1440).filter(m => inWindow(m, start, end))
  return own.length > 0 ? unique(own) : [start]
}

/**
 * A time for each draft: the emptiest day first, the best open hour on it. An
 * hour is open when none of the draft's platforms already has a post in it.
 * What doesn't fit comes back in `noRoom` and stays a draft; nothing is ever
 * put on top of another post.
 */
export function fillSlots(
  drafts: { id: string; platforms: string[] }[],
  taken: TakenPost[],
  times: QueueTimes,
): { slots: { id: string; at: Date }[]; noRoom: string[] } {
  const start = minutesOf(times.start, 9 * 60)
  const end   = minutesOf(times.end, 21 * 60)
  const today = localDayKey(times.now, times.timeZone)

  const load = new Map<string, number>()
  for (let i = 1; i <= times.days; i++) {
    const day = addDays(today, i)
    if (weekday(day) !== 0 && weekday(day) !== 6) load.set(day, 0)
  }

  const used = new Set<string>()
  const key  = (platform: string, day: string, minute: number) => `${platform} ${day} ${Math.floor(minute / 60)}`
  const take = (platforms: string[], day: string, minute: number) => {
    load.set(day, (load.get(day) ?? 0) + 1)
    for (const p of platforms) used.add(key(p, day, minute))
  }
  for (const post of taken) {
    const at = post.scheduled_at ? new Date(post.scheduled_at) : null
    if (!at || Number.isNaN(at.getTime())) continue
    const day = localDayKey(at, times.timeZone)
    if (load.has(day)) take(post.platforms ?? [], day, localMinute(at, times.timeZone))
  }

  const slots: { id: string; at: Date }[] = []
  const noRoom: string[] = []
  for (const draft of drafts) {
    const minutes = candidateMinutes(draft.platforms, start, end)
    const days = Array.from(load.keys()).sort((a, b) => (load.get(a)! - load.get(b)!) || a.localeCompare(b))
    let placed = false
    for (const day of days) {
      const minute = minutes.find(m => draft.platforms.every(p => !used.has(key(p, day, m))))
      if (minute === undefined) continue
      take(draft.platforms, day, minute)
      const clock = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
      slots.push({ id: draft.id, at: zonedTimeToUtc(day, clock, times.timeZone) })
      placed = true
      break
    }
    if (!placed) noRoom.push(draft.id)
  }
  return { slots, noRoom }
}

// ── Whose drafts ─────────────────────────────────────────────────────────────

/**
 * The drafts a workspace holds, as a PostgREST or() filter, for use with the
 * caller's own user_id. Drafts saved before workspaces were kept have none and
 * belong to the personal one. The Queue's count and Smart Queue both use it, so
 * the number on the button is the number it works through.
 */
export function draftsIn(workspace: { workspaceId: string; isPersonal: boolean }): string {
  return workspace.isPersonal
    ? `workspace_id.eq.${workspace.workspaceId},workspace_id.is.null`
    : `workspace_id.eq.${workspace.workspaceId}`
}
