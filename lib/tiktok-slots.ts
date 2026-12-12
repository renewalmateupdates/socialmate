/**
 * TikTok slots: save a TikTok's caption and time now, add the video later.
 *
 * Why (Reddit, Dec 11, 2026): most signups who connect only TikTok stop at
 * Studio's first step, choosing a video, so they leave their first session
 * with nothing scheduled. TikTok will not publish a caption without a video or
 * photos, so the caption-only first post a commenter suggested can't go out.
 * What can happen on day one is the plan: the caption and the time. The video
 * comes later, with a reminder.
 *
 * A slot is a `tiktok_posts` row with status 'draft', a scheduled_at and no
 * video. 'draft' was always allowed by the table's CHECK and nothing used it.
 * The scheduled sender (publishScheduledTiktokPosts) only ever reads status
 * 'scheduled', so a slot is never sent to TikTok. Adding the video goes through
 * /api/tiktok/post with the slot's id, which turns the same row into an
 * ordinary scheduled (or sent) post, through every check a new one gets.
 *
 * A slot uses none of the month's TikTok videos or a pack video: those are
 * counted when the video is added, by the same code as any other post.
 *
 * Pure, so scripts/test-tiktok-slots.mjs can hold it.
 */

import { TIKTOK_CAPTION_MAX } from './tiktok-studio'

/** How long before its time the reminder to add the video goes out. */
export const SLOT_REMINDER_LEAD_MS = 3 * 60 * 60 * 1000
/** A slot must be at least this far ahead, so there is time to add the video. */
export const SLOT_MIN_LEAD_MS = 30 * 60 * 1000
/** Open slots one account may hold at once. */
export const SLOT_MAX_OPEN = 20

/** Stored in error_message when a slot's time passes with no video. The row stays a slot. */
export const SLOT_MISSED_MESSAGE = 'No video was added by its time, so nothing went to TikTok. Add the video and pick a new time.'

export type SlotProblem =
  | 'caption_empty'
  | 'caption_too_long'
  | 'time_missing'
  | 'time_too_soon'
  | 'time_past_window'
  | 'too_many'

/** What's wrong with a slot before it is saved, or null when nothing is. */
export function slotProblem(s: {
  caption: string
  scheduledAt: string | null | undefined
  now: number
  /** The plan's last schedulable moment (scheduleHorizonFrom in lib/plan.ts). */
  horizon: number
  openSlots: number
}): SlotProblem | null {
  const caption = (s.caption ?? '').trim()
  if (!caption) return 'caption_empty'
  if (caption.length > TIKTOK_CAPTION_MAX) return 'caption_too_long'
  const at = s.scheduledAt ? Date.parse(s.scheduledAt) : NaN
  if (!Number.isFinite(at)) return 'time_missing'
  if (at < s.now + SLOT_MIN_LEAD_MS) return 'time_too_soon'
  if (at > s.horizon) return 'time_past_window'
  if (s.openSlots >= SLOT_MAX_OPEN) return 'too_many'
  return null
}

/** What to say for each problem. `windowPhrase` is scheduleWindowPhrase(), e.g. "2 weeks". */
export function slotProblemMessage(p: SlotProblem, windowPhrase: string): string {
  switch (p) {
    case 'caption_empty':    return 'Write the caption first. You can change it when you add the video.'
    case 'caption_too_long': return `TikTok captions can be up to ${TIKTOK_CAPTION_MAX.toLocaleString('en-US')} characters.`
    case 'time_missing':     return 'Pick when it should go out.'
    case 'time_too_soon':    return 'Pick a time at least 30 minutes from now, so there is time to add the video.'
    case 'time_past_window': return `Your plan schedules up to ${windowPhrase} ahead. Pick an earlier time.`
    case 'too_many':         return `You have ${SLOT_MAX_OPEN} TikToks waiting for a video. Add a video to one, or delete one, first.`
  }
}

export type SlotState = 'waiting' | 'soon' | 'missed'

/** Where a slot stands: plenty of time, inside the reminder window, or past its time. */
export function slotState(scheduledAt: string, now: number): SlotState {
  const at = Date.parse(scheduledAt)
  if (!Number.isFinite(at) || at <= now) return 'missed'
  return at - now <= SLOT_REMINDER_LEAD_MS ? 'soon' : 'waiting'
}

/** When the reminder goes out: SLOT_REMINDER_LEAD_MS before the slot, or now if that has passed. */
export function slotReminderAt(scheduledAt: string, now: number): number {
  return Math.max(now, Date.parse(scheduledAt) - SLOT_REMINDER_LEAD_MS)
}

export interface SlotRowLike {
  status: string | null
  scheduled_at: string | null
  video_url: string | null
  video_storage_path: string | null
}

/** Is this row a slot (still waiting for its video)? */
export function isOpenSlot(row: SlotRowLike): boolean {
  return row.status === 'draft' && !!row.scheduled_at && !row.video_url && !row.video_storage_path
}

/**
 * Should a reminder run still speak for this slot? Only while it is still a
 * slot with the same time it had when the run was queued: a slot that got its
 * video, was deleted or was moved is someone else's business now (a move
 * queues a run of its own).
 */
export function reminderStillDue(row: SlotRowLike | null, queuedFor: string): boolean {
  if (!row || !isOpenSlot(row)) return false
  return Date.parse(row.scheduled_at as string) === Date.parse(queuedFor)
}

/** The in-app note and email text for a slot that still has no video. */
export function slotReminderText(caption: string | null, scheduledAt: string, missed: boolean): { title: string; message: string } {
  const preview = (caption ?? '').trim().replace(/\s+/g, ' ')
  const short = preview.length > 80 ? `${preview.slice(0, 77)}...` : preview
  const quoted = short ? ` ("${short}")` : ''
  if (missed) {
    return {
      title:   'Your TikTok slot passed without a video',
      message: `The TikTok you planned${quoted} had no video at its time, so nothing went to TikTok. Your caption is saved: open TikTok Studio, add the video and pick a new time.`,
    }
  }
  return {
    title:   'Add the video to your TikTok',
    message: `Your TikTok${quoted} goes out soon and still needs its video. Open TikTok Studio and add it, or it won't post.`,
  }
}
