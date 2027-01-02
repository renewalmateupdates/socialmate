export const dynamic = 'force-dynamic'
// The platforms are given 50 seconds between them (PLATFORM_LIMIT_MS in
// lib/publish/http.ts). The rest is for saving what came of it.
export const maxDuration = 90
import { NextRequest, NextResponse, after } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { publishToAll } from '@/lib/publish'
import { postMediaUrls, publishOptionsFor } from '@/lib/publish/post-inputs'
import { MAX_PUBLISH_ATTEMPTS, retryDelayMs } from '@/lib/publish/retry'
import { emailLive, noteNotEverywhere, outcomeOf, tellFailed } from '@/lib/publish/outcome'
import { reasonLines } from '@/lib/publish/reasons'
import { scheduleNextTurn } from '@/lib/publish/series'
import { sentIdSaver } from '@/lib/publish/sent-ids'
import { claimPost, mayBeOut } from '@/lib/publish/claim'
import { inngest } from '@/lib/inngest'
import { logActivity } from '@/lib/workspace-activity'
import { dispatchWebhook } from '@/lib/webhooks'
import { countPublished } from '@/lib/post-activation'
import { repairSentPost, sentPlatformIds } from '@/lib/publish/repair-sent'
import { notDueYet } from '@/lib/publish/due'
import { accountScopeFor } from '@/lib/team-workspaces'
import { addReminder, raiseReminder, splitReminder } from '@/lib/reminder'

/**
 * "Settled here, nothing for you to add." The scheduled job reads a 409 that
 * way. On a 200 it tells the person the post was published to every platform it
 * names, whatever the answer says, so only a post that really was gets a 200.
 * Until Dec 24, 2026 a post that every platform had refused got one too, and
 * its author read "Post published successfully".
 */
const settled = (body: Record<string, unknown>) => NextResponse.json(body, { status: 409 })

/**
 * Sends one scheduled post that is due, and schedules the next turn of one that
 * repeats. Called by the scheduled job and its two backups, which prove it with
 * the internal key. "Post now" is /api/posts/create.
 */
export async function POST(request: NextRequest) {
  const key = request.headers.get('x-internal-key')
  if (!key || key !== process.env.CRON_SECRET) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { postId } = await request.json()
  if (!postId) return NextResponse.json({ error: 'postId is required' }, { status: 400 })

  // Atomic claim. Two independent schedulers can call this with the same
  // postId around the same moment (Inngest's own publishScheduledPost, and
  // the GitHub Actions backstop cron), and only the one that gets the row goes
  // on. A claim whose run died is taken over after 3 minutes, `cutOff` then.
  const { post, error: claimError, cutOff } = await claimPost(getSupabaseAdmin(), postId, ['scheduled'])
  if (claimError) {
    console.error('[PUBLISH-CLAIM] claim query failed:', claimError.message)
    return NextResponse.json({ error: 'Claim failed' }, { status: 500 })
  }
  if (!post) {
    // Settled already, or another caller has it. Either way this call must not
    // publish it: callers treat a 409 as "someone else handled it". The job looks
    // at a post still being sent again later, in case that run has died.
    const { data: there, error: lookError } = await getSupabaseAdmin().from('posts').select('status').eq('id', postId).maybeSingle()
    if (lookError) console.warn('[PUBLISH-CLAIM] could not see who has it:', lookError.message)
    return there?.status === 'scheduled'
      ? settled({ error: 'Another run is sending it', status: 'sending' })
      : settled({ error: 'Already published' })
  }

  // Moved later since this run was queued. Every caller of this branch only
  // means to publish a post that is due, so a post that isn't is released
  // untouched and given a wake-up for the time it actually holds. 409 is
  // what the Inngest job already reads as "handled elsewhere".
  if (notDueYet(post.scheduled_at)) {
    const { error: releaseError } = await getSupabaseAdmin()
      .from('posts')
      .update({ publish_claimed_at: null })
      .eq('id', postId)
    if (releaseError) console.warn('[PUBLISH-NOT-DUE] claim release failed:', releaseError.message)

    await inngest.send({
      name: 'post/scheduled',
      data: { postId, scheduledAt: post.scheduled_at },
    }).catch(err => console.error('[PUBLISH-NOT-DUE] inngest.send failed:', err))

    console.log(`[PUBLISH-NOT-DUE] Post ${postId} was moved to ${post.scheduled_at}; requeued, not sent`)
    return NextResponse.json({ error: 'Not due yet', scheduledAt: post.scheduled_at }, { status: 409 })
  }

  const userId: string = post.user_id
  // The next turn of a repeating post goes everywhere this one was meant for.
  const wholePost = { ...post }
  const nextTurn = () => scheduleNextTurn(getSupabaseAdmin(), wholePost, event => inngest.send(event))

  // An Instagram reminder is handed to the person, never published (lib/reminder.ts).
  // Alone, this post becomes theirs to post. With other platforms it gets a row of its
  // own and the rest go out below. A 409 is what the job reads as settled, and keeps it
  // from telling them the post was published.
  const { rest, reminder } = splitReminder(post.platforms)
  if (reminder) {
    try {
      if (rest.length === 0) {
        await raiseReminder(getSupabaseAdmin(), post)
        await nextTurn()
        return settled({ status: 'reminded' })
      }
      await addReminder(getSupabaseAdmin(), post)
      const { error } = await getSupabaseAdmin().from('posts').update({ platforms: rest }).eq('id', postId)
      if (error) throw new Error(error.message)
      post.platforms = rest
    } catch (err) {
      // Nothing has gone out. publishedOk keeps the job from calling the post failed, and it tries again.
      console.error('[PUBLISH-REMINDER]', err instanceof Error ? err.message : err)
      await getSupabaseAdmin().from('posts').update({ publish_claimed_at: null }).eq('id', postId)
      return NextResponse.json({ error: 'The Instagram reminder could not be saved', publishedOk: true }, { status: 500 })
    }
  }

  // Already sent on an earlier attempt whose status write failed. Repair
  // the status and stop: publishing again would post a duplicate. The
  // Inngest function has always checked this before calling here, but the
  // backstop cron calls this route directly and nothing checked on its
  // behalf.
  if (sentPlatformIds(post)) {
    const repair = await repairSentPost(post, 'publish-route')
    if (!repair.ok) {
      return NextResponse.json({
        publishedOk: true,
        error: 'Status repair failed',
        detail: repair.error,
      }, { status: 500 })
    }
    await nextTurn()
    return NextResponse.json({ status: repair.status, repaired: true })
  }

  // Whose accounts this goes to: the workspace owner's. A team member's
  // post carries the team member's user_id, and publishing with that found
  // none of the owner's accounts. Personal accounts have workspace_id = null.
  const { ownerId: accountOwnerId, accountWorkspaceId } =
    await accountScopeFor(getSupabaseAdmin(), post.workspace_id, userId)

  // The post's own choices, such as YouTube's visibility (lib/publish/post-inputs.ts).
  const publishOptions = await publishOptionsFor(getSupabaseAdmin(), post, { ownerId: accountOwnerId, accountWorkspaceId })

  // Actually publish to platforms. Each id is saved as its platform answers. A run
  // that died left word of the platforms it had started on: those may have the post,
  // so the person is asked to look instead of it going out twice.
  const sentIds = sentIdSaver(getSupabaseAdmin(), postId)
  const results = await publishToAll(
    accountOwnerId, post.platforms, post.content, post.destinations || {}, accountWorkspaceId, {}, postMediaUrls(post.media_urls),
    { ...publishOptions, onSent: sentIds.save, onStarting: sentIds.starting, mayBeOut: cutOff ? mayBeOut(post) : [] },
  )
  const outcome   = outcomeOf(results)
  const allFailed = outcome.status === 'failed'

  // ── Transient failure: reschedule instead of burning the post ───────────
  //
  // Scoped deliberately to the all-failed case. If even one platform
  // succeeded the post is 'partial', platform_post_ids is non-empty, and
  // re-running publishToAll would re-send to the platforms that already
  // worked. Partials keep the existing manual Retry button, which re-fires
  // only the failed platforms.
  //
  // Safe against double-posting: allFailed means platform_post_ids is empty
  // and status stays 'scheduled', so the guards at the top of the Inngest
  // function behave exactly as they do for a first attempt.
  const priorAttempts = Number(
    (post.metadata as Record<string, unknown> | null)?.publish_attempts ?? 0
  )
  const attemptsNow = priorAttempts + 1

  if (
    allFailed &&
    results.length > 0 &&
    results.every(r => r.retryable) &&
    attemptsNow < MAX_PUBLISH_ATTEMPTS
  ) {
    const retryAt = new Date(Date.now() + retryDelayMs(attemptsNow))

    const { error: requeueError } = await getSupabaseAdmin()
      .from('posts')
      .update({
        status:          'scheduled',
        scheduled_at:    retryAt.toISOString(),
        platform_errors: outcome.errors,
        metadata: {
          ...((post.metadata as Record<string, unknown> | null) ?? {}),
          publish_attempts:   attemptsNow,
          last_publish_error: Object.values(outcome.errors)[0] ?? null,
          original_scheduled_at:
            (post.metadata as Record<string, unknown> | null)?.original_scheduled_at
            ?? post.scheduled_at,
        },
      })
      .eq('id', postId)
      .eq('status', 'scheduled')   // only requeue if nothing else claimed it

    if (requeueError) {
      // Could not requeue: fall through and mark failed rather than leaving
      // the post in a state nothing will ever pick up again.
      console.error('[PUBLISH-RETRY] requeue failed, falling through to failed:', requeueError.message)
    } else {
      await inngest.send({
        name: 'post/scheduled',
        data: { postId, scheduledAt: retryAt.toISOString() },
      }).catch(err => console.error('[PUBLISH-RETRY] inngest.send failed:', err))

      console.log(
        `[PUBLISH-RETRY] Post ${postId} hit a transient failure ` +
        `(attempt ${attemptsNow}/${MAX_PUBLISH_ATTEMPTS}), requeued for ${retryAt.toISOString()}`
      )
      return NextResponse.json({
        status:   'retrying',
        attempt:  attemptsNow,
        retryAt:  retryAt.toISOString(),
        errors:   outcome.errors,
      })
    }
  }

  // The ids come before the status: they are what stops a second send if the
  // write below fails. This one is for any that didn't save as it landed.
  await sentIds.finish()

  // Settled: the status, why any platform refused, and the claim let go so that
  // Retry can take it. publishedOk tells the job the post did go out even though
  // this answers 500, so it is never marked failed.
  let statusError: string | null = null
  for (let attempt = 1; attempt <= 3; attempt++) {
    const { error } = await getSupabaseAdmin()
      .from('posts')
      .update({
        status:             outcome.status,
        published_at:       allFailed ? null : new Date().toISOString(),
        platform_errors:    Object.keys(outcome.errors).length > 0 ? outcome.errors : null,
        publish_claimed_at: null,
      })
      .eq('id', postId)
    statusError = error?.message ?? null
    if (!statusError) break
    console.warn(`[STATUS-UPDATE] Attempt ${attempt} failed for post ${postId}:`, statusError)
    if (attempt < 3) await new Promise(r => setTimeout(r, 300 * attempt))
  }
  if (statusError) {
    console.error('[STATUS-UPDATE] All 3 attempts failed for post', postId, statusError)
    return NextResponse.json({
      publishedOk: !allFailed,
      error: 'Status update failed after 3 attempts',
      detail: statusError,
      status: outcome.status,
    }, { status: 500 })
  }
  console.log(`[STATUS-UPDATE] Post ${postId} → ${outcome.status}`)

  // Outbound webhooks. after() keeps the function alive until delivery
  // finishes: a bare promise left running past the response can be frozen with
  // it, and the user's endpoint never hears about the post (found Nov 13, 2026).
  after(() => dispatchWebhook(userId, allFailed ? 'post.failed' : 'post.published', {
    post_id:      postId,
    content:      post.content,
    platforms:    post.platforms,
    published_at: new Date().toISOString(),
  }).catch(() => {}))

  if (allFailed) {
    await tellFailed(getSupabaseAdmin(), post, outcome.errors, await nextTurn())
    return settled({ error: reasonLines(outcome.errors).join(' ') || 'Not sent', status: 'failed', results })
  }

  // Some platforms went out and every failure was a "try again shortly" one
  // (a platform still processing a video, a busy API). Retry just those
  // platforms in a few minutes instead of waiting for someone to press
  // Retry (retryPartialPost in lib/inngest.ts, Dec 15, 2026).
  const partial     = outcome.status === 'partial'
  const tryingAgain = partial && results.filter(r => !r.success).every(r => r.retryable)
  if (tryingAgain) {
    await inngest.send({ name: 'post/retry-failed', data: { postId, attempt: 1 } })
      .catch(err => console.error('[PUBLISH-RETRY] partial retry send failed:', err))
  }

  await countPublished(getSupabaseAdmin(), post, outcome, 'scheduled')

  // Engagement for Bluesky and Mastodon posts is read a while later.
  if (outcome.ids.bluesky || outcome.ids.mastodon) {
    await inngest.send({ name: 'post/published', data: { postId, userId, platformPostIds: outcome.ids } }).catch(() => {})
  }

  if (partial) await noteNotEverywhere(getSupabaseAdmin(), post, outcome, tryingAgain)
  await emailLive(getSupabaseAdmin(), post, outcome, tryingAgain)

  if (post.workspace_id) {
    await logActivity({
      workspace_id: post.workspace_id,
      user_id:      userId,
      action:       'post_published',
      entity_type:  'post',
      entity_id:    postId,
      metadata:     { platforms: post.platforms, status: outcome.status },
    })
  }

  await nextTurn()

  const answer = { success: true, results, status: outcome.status }
  return partial ? settled(answer) : NextResponse.json(answer)
}
