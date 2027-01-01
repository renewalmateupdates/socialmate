import type { SupabaseClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { listPlatformNames } from '@/lib/connected-platforms'
import { roomForNotices } from '@/lib/email-quota'
import { isInternalEmail } from '@/lib/internal-accounts'
import { escapeHtml } from '@/lib/iris-email'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { createNotification } from '@/lib/notify'
import type { PublishResult } from '@/lib/publish'
import { reasonLines } from './reasons'
import { repairSentPost, sentPlatformIds } from './repair-sent'
import { nextTurnLines, scheduleNextTurn, type NextTurn, type SendEvent } from './series'

/**
 * What a publish came to, and telling the person (Dec 24, 2026).
 *
 * A scheduled post that every platform refused was announced as "Post published
 * successfully", and the email about a failed one said "Unknown error". Every
 * way of sending a post words its result here now.
 */

export type Outcome = {
  status: 'published' | 'partial' | 'failed'
  /** The new post's id on each platform that took it. */
  ids: Record<string, string>
  /** Why, for each platform that didn't. */
  errors: Record<string, string>
}

type Told = { id?: string; user_id: string; content?: string | null }

export function outcomeOf(results: PublishResult[]): Outcome {
  const ids: Record<string, string> = {}
  const errors: Record<string, string> = {}
  for (const r of results) {
    if (!r.success) errors[r.platform] = r.userError ?? r.error ?? 'It was not sent.'
    else if (r.postId) ids[r.platform] = r.postId
  }
  const sent = results.filter(r => r.success).length
  return { status: sent === 0 ? 'failed' : sent < results.length ? 'partial' : 'published', ids, errors }
}

/** "Your post is live" for a first post, and any post that some platform refused, with the reasons. */
export async function emailLive(db: SupabaseClient, post: Told, { ids, errors }: Outcome, tryingAgain = false): Promise<void> {
  const sent = listPlatformNames(Object.keys(ids))
  const refused = Object.keys(errors)
  if (refused.length === 0) {
    if (!(await isFirstPost(db, post))) return
    return email(db, post, ['post_published'], { good: true, title: 'Your post is live ✓', lines: [`Published to ${sent}.`] })
  }
  return email(db, post, ['post_published', 'post_failed'], {
    good: true,
    title: `Your post went out to ${sent}, but not to ${listPlatformNames(refused)}`,
    lines: partialLines(errors, tryingAgain),
  })
}

/**
 * Whether nothing of theirs went out before. Only a first post is emailed (Joshua, Jan 1, 2027): the
 * app says it for every post, and 100 emails a day are shared with sign-ups and password resets.
 */
async function isFirstPost(db: SupabaseClient, post: Told): Promise<boolean> {
  const { data, error } = await db.from('posts').select('id')
    .eq('user_id', post.user_id).in('status', ['published', 'partial']).limit(2)
  if (error) { console.warn('[publish] could not read earlier posts, not emailing:', error.message); return false }
  return !(data ?? []).some(p => p.id !== post.id)
}

const partialLines = (errors: Outcome['errors'], tryingAgain: boolean) =>
  tryingAgain ? [...reasonLines(errors), 'SocialMate will try again in a few minutes.'] : reasonLines(errors)

/** Tells the author, in the app, which platforms refused a scheduled post and why. */
export async function noteNotEverywhere(db: SupabaseClient, post: Told, { ids, errors }: Outcome, tryingAgain: boolean): Promise<void> {
  await createNotification(db, {
    userId: post.user_id,
    type:   'post_failed',
    title:  `Your post went out to ${listPlatformNames(Object.keys(ids))}, but not to ${listPlatformNames(Object.keys(errors))}`,
    message: partialLines(errors, tryingAgain).join(' '),
    href:   '/queue',
  })
}

const NO_REASON = 'Something went wrong on our side while this post was going out. Look at your pages first. If it isn\'t there, press Retry in the Queue.'

/** Tells the author a scheduled post went nowhere. `next` is what became of the turn after it, for one that repeats. */
export async function tellFailed(
  db: SupabaseClient, post: Told, errors: Record<string, string>, next?: NextTurn | null,
): Promise<void> {
  const lines = reasonLines(errors)
  if (lines.length === 0) lines.push(NO_REASON)
  lines.push(...nextTurnLines(next))
  await createNotification(db, {
    userId: post.user_id, type: 'post_failed', title: 'A scheduled post did not go out', message: lines.join(' '), href: '/queue',
  })
  await email(db, post, ['post_failed'], { good: false, title: 'Your scheduled post did not go out', lines })
}

/**
 * Ends a scheduled post whose publish never gave an answer. One that reached a
 * platform is recorded as sent, not failed: its ids are on the row. A post
 * something else has already settled is left alone. One that repeats gets its
 * next turn, queued through `send`.
 */
export async function failPost(
  db: SupabaseClient, postId: string, send: SendEvent,
): Promise<'failed' | 'published' | 'partial' | 'left'> {
  const { data: post, error } = await db
    .from('posts')
    .select('id, user_id, workspace_id, content, platforms, destinations, media_urls, platform_post_ids, platform_errors, status, scheduled_at, metadata, is_recurring, recurrence_rule, recurrence_end_date, recurrence_parent_id')
    .eq('id', postId)
    .maybeSingle()
  if (error) throw new Error(`Could not read post ${postId}: ${error.message}`)
  if (!post || post.status !== 'scheduled') return 'left'

  if (sentPlatformIds(post)) {
    const repair = await repairSentPost(post, 'fail')
    if (!repair.ok) throw new Error(`Post ${postId} was sent but its status could not be repaired: ${repair.error}`)
    return repair.status
  }

  const { data: rows, error: writeError } = await db
    .from('posts')
    .update({ status: 'failed', publish_claimed_at: null })
    .eq('id', postId)
    .eq('status', 'scheduled')
    .select('id')
  if (writeError) throw new Error(`Could not mark post ${postId} failed: ${writeError.message}`)
  if (!rows?.length) return 'left'
  await tellFailed(db, post, post.platform_errors ?? {}, await scheduleNextTurn(db, post, send))
  return 'failed'
}

type Letter = { good: boolean; title: string; lines: string[] }
type EmailSetting = 'post_published' | 'post_failed'

let resend: Resend | null = null

/**
 * Goes out unless they turned off every setting it falls under. Never fails the post it is about.
 * A letter with nothing but good news is the first to stop when the day's emails run low, and our
 * own accounts never get one: the app has said it already (Dec 25, 2026).
 */
async function email(db: SupabaseClient, post: Told, settings: EmailSetting[], letter: Letter): Promise<void> {
  try {
    const { data, error } = await db.from('user_settings').select('notification_prefs').eq('user_id', post.user_id).maybeSingle()
    // Without their answer, assume it could be no. The notice in the app is there either way.
    if (error) { console.warn('[publish] email settings lookup failed, not sending:', error.message); return }
    const prefs = (data?.notification_prefs ?? {}) as Partial<Record<EmailSetting, boolean>>
    if (settings.every(s => prefs[s] === false)) return

    const { data: auth } = await db.auth.admin.getUserById(post.user_id)
    const to = auth?.user?.email
    if (!to) return
    if (!settings.includes('post_failed') && (isInternalEmail(to) || !(await roomForNotices(db)))) return
    resend ??= new Resend(process.env.RESEND_API_KEY!)
    await logIfRejected(`publish email (${settings[0]})`, resend.emails.send({
      from: 'SocialMate <notifications@socialmate.studio>', replyTo: REPLY_TO, to, subject: letter.title, html: letterHtml(letter, post.content),
    }))
  } catch (err) {
    console.error('[publish] email failed (non-fatal):', err)
  }
}

export function letterHtml({ good, title, lines }: Letter, content?: string | null): string {
  const text = Array.from(content ?? '')
  const preview = text.slice(0, 100).join('') + (text.length > 100 ? '...' : '')
  const [fill, edge, ink] = good ? ['#f0fdf4', '#22c55e', '#166534'] : ['#fff5f5', '#dc2626', '#991b1b']
  return `
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      <div style="background:${fill};border-left:4px solid ${edge};padding:16px;border-radius:8px;margin-bottom:20px;">
        <h2 style="margin:0 0 8px;color:${ink};font-size:18px;">${escapeHtml(title)}</h2>
        ${lines.map(line => `<p style="margin:0 0 6px;color:${ink};font-size:14px;line-height:1.5;">${escapeHtml(line)}</p>`).join('')}
      </div>
      ${preview.trim() ? `<p style="color:#374151;font-size:14px;background:#f9fafb;padding:12px;border-radius:6px;border:1px solid #e5e7eb;">"${escapeHtml(preview)}"</p>` : ''}
      <a href="https://socialmate.studio/queue" style="display:inline-block;background:#000;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-size:14px;margin-top:8px;">Open the Queue</a>
      <p style="color:#6b7280;font-size:12px;margin-top:20px;">To stop these emails, go to Settings, then Notifications.</p>
    </div>`
}
