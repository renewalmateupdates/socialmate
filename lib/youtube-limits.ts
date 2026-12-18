import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * How many videos one account may send to YouTube (Dec 4, 2026).
 *
 * YouTube gives the whole app 100 uploads a day (videos.insert, which resets at
 * midnight Pacific time), so without a limit one person could use them all.
 * Every plan gets the same allowance. These are SocialMate's limits, not
 * YouTube's, and the app says so wherever it names them (Developer Policies
 * III.C.6 and III.C.7). The monthly one also bounds what the video downloads
 * cost us.
 *
 * The count is rows in usage_events, one per upload that reached YouTube or is
 * reaching it, so deleting a post does not hand its upload back. People can add
 * rows of their own through the API but cannot delete or change any, so the
 * count can only be pushed up, and only for themselves.
 */
export const YOUTUBE_UPLOADS_PER_DAY = 3
export const YOUTUBE_UPLOADS_PER_MONTH = 30
export const YOUTUBE_UPLOAD_EVENT = 'youtube_upload'

/**
 * Our own accounts (lib/internal-accounts.ts) post each brand's clips (Joshua,
 * Dec 17, 2026): 10 a day leaves about 90 of the app's 100 for everyone else.
 * Customers keep the limits above, and nothing public names these.
 */
export const INTERNAL_YOUTUBE_UPLOADS_PER_DAY = 10
export const INTERNAL_YOUTUBE_UPLOADS_PER_MONTH = 300

export const YOUTUBE_LIMIT_NOTE =
  `SocialMate sends up to ${YOUTUBE_UPLOADS_PER_DAY} videos a day and ${YOUTUBE_UPLOADS_PER_MONTH} a month to YouTube per account, ` +
  `up to 50 MB each. These are our limits, not YouTube's.`

type Span = 'day' | 'month'
export type Window = { start: Date; end: Date }

const pacificFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
})

function pacificParts(at: Date) {
  const parts = pacificFormat.formatToParts(at)
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value)
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour') }
}

/** The instant a Pacific calendar day starts. month is 1-based; day and month may overflow. */
function pacificMidnight(year: number, month: number, day: number): Date {
  // 07:00 UTC in summer, 08:00 in winter. The clocks change at 2 a.m., so
  // exactly one of the two is that day's midnight.
  const summer = new Date(Date.UTC(year, month - 1, day, 7))
  return pacificParts(summer).hour === 0 ? summer : new Date(Date.UTC(year, month - 1, day, 8))
}

/** YouTube's quota day: the Pacific calendar day `at` falls in. */
export function youtubeDayWindow(at: Date): Window {
  const { year, month, day } = pacificParts(at)
  return { start: pacificMidnight(year, month, day), end: pacificMidnight(year, month, day + 1) }
}

export function youtubeMonthWindow(at: Date): Window {
  const { year, month } = pacificParts(at)
  return { start: pacificMidnight(year, month, 1), end: pacificMidnight(year, month + 1, 1) }
}

type SpanRule = { span: Span; window: (at: Date) => Window; limit: number }

export function youtubeSpans(internal: boolean): SpanRule[] {
  return [
    { span: 'day', window: youtubeDayWindow, limit: internal ? INTERNAL_YOUTUBE_UPLOADS_PER_DAY : YOUTUBE_UPLOADS_PER_DAY },
    { span: 'month', window: youtubeMonthWindow, limit: internal ? INTERNAL_YOUTUBE_UPLOADS_PER_MONTH : YOUTUBE_UPLOADS_PER_MONTH },
  ]
}

/** Whether the owner is one of ours. A failed lookup means the customer limits. */
async function ownerIsInternal(db: SupabaseClient, ownerId: string): Promise<boolean> {
  try {
    // Loaded here, not at the top, so scripts that read the limits can load
    // this file without the app's path aliases.
    const { isInternalEmail } = await import('@/lib/internal-accounts')
    const { data, error } = await db.auth.admin.getUserById(ownerId)
    if (error) console.warn('[youtube-limits] owner lookup failed:', error.message)
    return isInternalEmail(data?.user?.email)
  } catch {
    return false
  }
}

/** What someone reads when a limit stops an upload, or stops one being planned. */
export function youtubeLimitMessage(span: Span, when: 'upload' | 'plan', limit = span === 'day' ? YOUTUBE_UPLOADS_PER_DAY : YOUTUBE_UPLOADS_PER_MONTH): string {
  if (when === 'upload') {
    const retry = span === 'day' ? 'after midnight Pacific time' : 'next month'
    return `You've used your ${limit} YouTube uploads for this ${span} (SocialMate's limit, not YouTube's). Press Retry on the post ${retry}.`
  }
  return (
    `You already have ${limit} YouTube videos sent or scheduled for that ${span}. SocialMate sends up to ${limit} a ${span} ` +
    `per account (our limit, not YouTube's). Pick a later ${span === 'day' ? 'day' : 'month'}, or untick YouTube.`
  )
}

export interface UploadSlot {
  /** Hands the upload back. For anything that did not end with a video on YouTube. */
  release: () => Promise<void>
}

/**
 * Takes one of the account's uploads before the video is sent, or throws the
 * message above. The row is written first and then ranked against the others,
 * so two videos due in the same second cannot both take the last place.
 * A database failure never blocks an upload: YouTube still enforces the app's
 * own allowance.
 */
export async function reserveYouTubeUpload(db: SupabaseClient, ownerId: string): Promise<UploadSlot> {
  const { data: mine, error } = await db
    .from('usage_events')
    .insert({ user_id: ownerId, event_type: YOUTUBE_UPLOAD_EVENT, metadata: {} })
    .select('id, created_at')
    .single()
  if (error || !mine) {
    console.warn('[youtube-limits] could not record the upload:', error?.message)
    return { release: async () => {} }
  }

  const release = async () => {
    const { error: deleteError } = await db.from('usage_events').delete().eq('id', mine.id)
    if (deleteError) console.warn('[youtube-limits] could not hand the upload back:', deleteError.message)
  }

  for (const { span, window, limit } of youtubeSpans(await ownerIsInternal(db, ownerId))) {
    const { start, end } = window(new Date(mine.created_at))
    const { data: first, error: readError } = await db
      .from('usage_events')
      .select('id')
      .eq('user_id', ownerId)
      .eq('event_type', YOUTUBE_UPLOAD_EVENT)
      .gte('created_at', start.toISOString())
      .lt('created_at', end.toISOString())
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(limit)
    if (readError || !first) {
      console.warn('[youtube-limits] could not count uploads:', readError?.message)
      continue
    }
    if (!first.some(row => row.id === mine.id)) {
      await release()
      throw new Error(youtubeLimitMessage(span, 'upload', limit))
    }
  }

  return { release }
}

/**
 * Why a YouTube video can't be planned for `at`, or null: uploads already made
 * in that day and month, plus videos already scheduled in them across every
 * workspace this account owns. A courtesy, so a post doesn't save as Scheduled
 * only to fail at its time; reserveYouTubeUpload is what enforces the limit.
 */
export async function youtubePlanProblem(db: SupabaseClient, ownerId: string, at: Date): Promise<string | null> {
  if (Number.isNaN(at.getTime())) return null
  const { data: spaces, error } = await db.from('workspaces').select('id').eq('owner_id', ownerId)
  if (error) {
    console.warn('[youtube-limits] workspace lookup failed:', error.message)
    return null
  }
  const workspaceIds = (spaces ?? []).map(w => w.id as string)

  for (const { span, window, limit } of youtubeSpans(await ownerIsInternal(db, ownerId))) {
    const { start, end } = window(at)
    const [sent, planned] = await Promise.all([
      db.from('usage_events')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', ownerId)
        .eq('event_type', YOUTUBE_UPLOAD_EVENT)
        .gte('created_at', start.toISOString())
        .lt('created_at', end.toISOString()),
      workspaceIds.length === 0
        ? Promise.resolve({ count: 0, error: null })
        : db.from('posts')
            .select('id', { count: 'exact', head: true })
            .in('workspace_id', workspaceIds)
            .eq('status', 'scheduled')
            .contains('platforms', ['youtube'])
            .gte('scheduled_at', start.toISOString())
            .lt('scheduled_at', end.toISOString()),
    ])
    if (sent.error || planned.error) {
      console.warn('[youtube-limits] count failed:', sent.error?.message ?? planned.error?.message)
      continue
    }
    if ((sent.count ?? 0) + (planned.count ?? 0) >= limit) return youtubeLimitMessage(span, 'plan', limit)
  }
  return null
}
