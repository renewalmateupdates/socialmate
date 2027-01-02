import type { SupabaseClient } from '@supabase/supabase-js'
import { rowIdFor } from '@/lib/affiliate-balance'
import { roomForNotices } from '@/lib/email-quota'
import { sendMail } from '@/lib/mail'
import { createNotification } from '@/lib/notify'
import { deliverPush } from '@/lib/web-push-send'
import { vapidSender } from '@/lib/web-push-server'
import { metaOf, readySince, REMINDER, reminderPath, splitReminder } from '@/lib/reminder-platform'

/**
 * Instagram reminders (Jan 1, 2027). SocialMate can't post to Instagram until Meta
 * approves it, so at the post's time it pings the person, and /remind/<id> hands them
 * the caption and the picture to post themselves. Free, on every plan.
 *
 * `instagram_reminder` is a platform in posts.platforms. Nothing ever publishes to it:
 * when the post is due it becomes a draft with metadata.reminder.at ("ready for you"),
 * and it is published only once the person says they posted it. So it is never counted,
 * announced or shown as posted before that.
 *
 * With other platforms on the same post, those go out as usual and the reminder becomes
 * a row of its own.
 */
type Post = {
  id: string; user_id: string; workspace_id?: string | null; content?: string | null; platforms?: string[] | null
  media_urls?: string[] | null; scheduled_at?: string | null; metadata?: unknown
}

/** Makes the due post the person's to post, then tells them. Throws when it can't be saved, and nothing is sent then. */
export async function raiseReminder(db: SupabaseClient, post: Post, now = new Date()): Promise<void> {
  const { data, error } = await db.from('posts')
    .update({ status: 'draft', publish_claimed_at: null, metadata: { ...metaOf(post.metadata), reminder: { at: now.toISOString() } } })
    .eq('id', post.id).eq('status', 'scheduled').select('id')
  if (error) throw new Error(`reminder not saved: ${error.message}`)
  if (data?.length) await ping(db, post)
}

/** The reminder half of a post that goes to other platforms too. One per post, however often this runs. */
export async function addReminder(db: SupabaseClient, post: Post, now = new Date()): Promise<string> {
  const id = rowIdFor(`instagram reminder ${post.id}`)
  const { accounts: _accounts, client_review: _review, ...meta } = metaOf(post.metadata)
  const { error } = await db.from('posts').insert({
    id, user_id: post.user_id, workspace_id: post.workspace_id ?? null, content: post.content, platforms: [REMINDER],
    media_urls: post.media_urls ?? null, scheduled_at: post.scheduled_at ?? null, status: 'draft', metadata: { ...meta, reminder: { at: now.toISOString() } },
  })
  if (error?.code === '23505') return id
  if (error) throw new Error(`reminder not saved: ${error.message}`)
  await ping(db, { ...post, id })
  return id
}

/**
 * Their phone first. An email only when no device took it, and only while the day has
 * room: sign-ups and password resets share the same 100. The bell in the app always.
 * Nothing here throws: the post is already waiting on /remind and in the Queue.
 */
async function ping(db: SupabaseClient, post: Post): Promise<void> {
  const path = reminderPath(post.id), text = (post.content ?? '').replace(/\s+/g, ' ').trim()
  const short = text.length > 90 ? `${text.slice(0, 89)}…` : text
  await createNotification(db, { userId: post.user_id, type: 'reminder', title: 'Time to post on Instagram', message: short, href: path })
  try {
    const send = vapidSender()
    const push = send ? await deliverPush(db, send, post.user_id, JSON.stringify({
      title: 'Time to post on Instagram', body: short, url: path, tag: `remind-${post.id}`, requireInteraction: true,
    })) : null
    if (push?.kind === 'done' && push.result.sent > 0) return
    if (!(await roomForNotices(db))) return
    const { data } = await db.auth.admin.getUserById(post.user_id)
    if (!data.user?.email) return
    const url = `${process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'}${path}`
    const safe = short.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
    const { error } = await sendMail({
      to: data.user.email,
      subject: 'Time to post on Instagram',
      html: `<p>Your Instagram post is ready for you to post:</p><p style="color:#555">${safe}</p><p><a href="${url}">Open it on your phone</a>. The caption and the picture are there, ready to go.</p><p style="color:#777;font-size:13px">You asked for this reminder in Compose. To get it on your phone instead, open SocialMate on your phone and turn on push under Settings, Notifications.</p>`,
    })
    if (error) console.warn('[reminder] email refused:', error.message)
  } catch (err) {
    console.error('[reminder] could not reach them, it waits in the app:', err instanceof Error ? err.message : err)
  }
}

/** "I posted it": from now on it is a published post like any other. */
export async function markPosted(db: SupabaseClient, post: Post, now = new Date()): Promise<boolean> {
  const meta = metaOf(post.metadata)
  const { data, error } = await db.from('posts')
    .update({ status: 'published', published_at: now.toISOString(), metadata: { ...meta, reminder: { ...metaOf(meta.reminder), posted: now.toISOString() } } })
    .eq('id', post.id).eq('status', 'draft').select('id')
  if (error) throw new Error(error.message)
  return Boolean(data?.length)
}

/** Asks again at `at`. The publish job wakes it like any scheduled post. */
export async function remindAgain(db: SupabaseClient, post: Post, at: Date): Promise<boolean> {
  const { reminder: _reminder, ...meta } = metaOf(post.metadata)
  const { data, error } = await db.from('posts')
    .update({ status: 'scheduled', scheduled_at: at.toISOString(), metadata: meta })
    .eq('id', post.id).eq('status', 'draft').select('id')
  if (error) throw new Error(error.message)
  return Boolean(data?.length)
}

/** Keeps it as an ordinary draft that no longer waits for them. */
export async function stopReminding(db: SupabaseClient, post: Post): Promise<boolean> {
  const { reminder: _reminder, ...meta } = metaOf(post.metadata)
  const { data, error } = await db.from('posts').update({ metadata: meta }).eq('id', post.id).eq('status', 'draft').select('id')
  if (error) throw new Error(error.message)
  return Boolean(data?.length)
}

export { readySince, REMINDER, reminderPath, splitReminder }
