/**
 * Reminders for TikTok slots (lib/tiktok-slots.ts): a TikTok whose caption and
 * time were saved before its video.
 *
 * `tiktok/slot-saved` (sent by /api/tiktok/slots) sleeps until a few hours
 * before the slot, and if it still has no video, leaves an in-app note and
 * emails the creator unless they said no to our email anywhere
 * (lib/email-optouts.ts). It then sleeps until the slot's time and, if there
 * is still no video, marks the slot missed and says so. A slot is never sent
 * to TikTok: the scheduled sender reads only status 'scheduled', and a slot is
 * 'draft' until its video arrives. So this job never touches TikTok, the
 * monthly count or a pack video, none of which a slot holds.
 *
 * A daily sweep catches a slot whose event was lost (Inngest down when it was
 * saved): it marks missed any slot past its time that nothing has spoken for.
 *
 * Missed means: still 'draft', `error_message` set. The caption stays, so the
 * creator can add the video and pick a new time from Studio.
 */
import { inngest } from '@/lib/inngest'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { createNotification } from '@/lib/notify'
import { sendMail, logIfRejected } from '@/lib/mail'
import { hasOptedOut } from '@/lib/email-optouts'
import { recordFunnel } from '@/lib/usage'
import {
  SLOT_MISSED_MESSAGE, isOpenSlot, reminderStillDue, slotReminderAt, slotReminderText,
} from '@/lib/tiktok-slots'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
const STUDIO_PATH = '/tiktok/studio?from=slot_reminder'

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** The reminder email. Exported for the test. */
export function slotReminderEmailHtml(title: string, message: string): string {
  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;color:#18181b;">
  <p style="font-size:15px;line-height:1.7;margin:0 0 16px;">Hi,</p>
  <p style="font-size:15px;line-height:1.7;margin:0 0 24px;">${escapeHtml(message)}</p>
  <a href="${APP_URL}${STUDIO_PATH}" style="display:inline-block;background:#18181b;color:#ffffff;font-size:14px;font-weight:700;padding:12px 24px;border-radius:10px;text-decoration:none;">${escapeHtml(title.startsWith('Add') ? 'Add the video' : 'Open TikTok Studio')}</a>
  <p style="font-size:13px;color:#71717a;margin-top:28px;">You're getting this because you planned a TikTok in SocialMate. Reply "unsubscribe" and we won't email you again.</p>
</div>`
}

type SlotRow = {
  id: string
  user_id: string
  status: string | null
  scheduled_at: string | null
  video_url: string | null
  video_storage_path: string | null
  post_caption: string | null
  error_message: string | null
}

async function readSlot(id: string): Promise<SlotRow | null> {
  const { data, error } = await getSupabaseAdmin().from('tiktok_posts').select('*').eq('id', id).maybeSingle()
  // A failed read throws so the step retries; a missing row is a deleted slot.
  if (error) throw new Error(`[tiktok-slots] could not read slot ${id}: ${error.message}`)
  return (data as SlotRow | null) ?? null
}

/** Marks a slot missed and tells the creator, once: the write only matches a slot not already marked. */
async function markMissed(row: SlotRow, via: 'timer' | 'sweep'): Promise<boolean> {
  const db = getSupabaseAdmin()
  const { data, error } = await db
    .from('tiktok_posts')
    .update({ error_message: SLOT_MISSED_MESSAGE })
    .eq('id', row.id)
    .eq('status', 'draft')
    .is('video_url', null)
    .is('error_message', null)
    .select('id')
  if (error) throw new Error(`[tiktok-slots] could not mark ${row.id} missed: ${error.message}`)
  if (!data?.length) return false
  const text = slotReminderText(row.post_caption, row.scheduled_at as string, true)
  await createNotification(db, {
    userId:  row.user_id,
    type:    'post_failed',
    title:   text.title,
    message: text.message,
    href:    '/tiktok/studio',
    data:    { tiktok_post_id: row.id, reason: 'slot_no_video' },
  })
  recordFunnel(db, row.user_id, 'tiktok_post_failed', { mode: 'slot', stage: 'no_video', code: 'slot_no_video', via })
  return true
}

export const remindTiktokSlot = inngest.createFunction(
  { id: 'remind-tiktok-slot', concurrency: { limit: 5 } },
  { event: 'tiktok/slot-saved' },
  async ({ event, step }) => {
    const { slotId, scheduledAt } = event.data as { slotId: string; scheduledAt: string }
    if (!slotId || !scheduledAt) return { skipped: 'bad_event' }

    await step.sleepUntil('wait-for-reminder', new Date(slotReminderAt(scheduledAt, Date.now())))

    const reminded = await step.run('remind', async () => {
      const row = await readSlot(slotId)
      if (!reminderStillDue(row, scheduledAt)) return false
      const slot = row as SlotRow
      const db = getSupabaseAdmin()
      const text = slotReminderText(slot.post_caption, scheduledAt, false)
      await createNotification(db, {
        userId:  slot.user_id,
        type:    'tiktok_slot_reminder',
        title:   text.title,
        message: text.message,
        href:    '/tiktok/studio',
        data:    { tiktok_post_id: slot.id },
      })
      // Email only to someone who has not said no to our email anywhere.
      if (await hasOptedOut(db, slot.user_id)) return 'note_only'
      const { data: authUser, error: userErr } = await db.auth.admin.getUserById(slot.user_id)
      if (userErr) console.warn('[tiktok-slots] could not read the account for the email:', userErr.message)
      const email = authUser?.user?.email
      if (!email) return 'note_only'
      await logIfRejected('tiktok slot reminder', sendMail({
        to: email,
        subject: text.title,
        html: slotReminderEmailHtml(text.title, text.message),
      }))
      return 'note_and_email'
    })

    await step.sleepUntil('wait-for-slot-time', new Date(scheduledAt))

    const missed = await step.run('check-at-time', async () => {
      const row = await readSlot(slotId)
      if (!reminderStillDue(row, scheduledAt)) return false
      return markMissed(row as SlotRow, 'timer')
    })

    return { reminded, missed }
  },
)

export const sweepMissedTiktokSlots = inngest.createFunction(
  { id: 'sweep-missed-tiktok-slots' },
  { cron: '20 8 * * *' },
  async ({ step }) => {
    return step.run('sweep', async () => {
      const { data, error } = await getSupabaseAdmin()
        .from('tiktok_posts')
        .select('*')
        .eq('status', 'draft')
        .is('video_url', null)
        .is('error_message', null)
        .not('scheduled_at', 'is', null)
        // An hour of grace, so a slot due just now is the timer's to mark.
        .lte('scheduled_at', new Date(Date.now() - 60 * 60 * 1000).toISOString())
        .limit(100)
      if (error) throw new Error(`[tiktok-slots] sweep read failed: ${error.message}`)
      let marked = 0
      for (const row of (data ?? []) as SlotRow[]) {
        if (isOpenSlot(row) && await markMissed(row, 'sweep')) marked++
      }
      return { checked: data?.length ?? 0, marked }
    })
  },
)
