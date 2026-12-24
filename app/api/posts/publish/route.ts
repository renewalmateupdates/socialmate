export const dynamic = 'force-dynamic'
// Publishing a post with a video waits on each platform to process it
// (lib/publish/video.ts). 60 s is the longest any route here sets.
export const maxDuration = 60
import { NextRequest, NextResponse, after } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { publishToAll } from '@/lib/publish'
import { postMediaUrls, publishOptionsFor } from '@/lib/publish/post-inputs'
import { MAX_PUBLISH_ATTEMPTS, retryDelayMs } from '@/lib/publish/retry'
import { inngest } from '@/lib/inngest'
import { Resend } from 'resend'
import { logActivity } from '@/lib/workspace-activity'
import { dispatchWebhook } from '@/lib/webhooks'
import { recordFunnel } from '@/lib/usage'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { handleFirstPostCredits, updateStreak } from '@/lib/post-activation'
import { repairSentPost, sentPlatformIds } from '@/lib/publish/repair-sent'
import { notDueYet } from '@/lib/publish/due'
import { accountScopeFor } from '@/lib/team-workspaces'
import { getSignedInUser } from '@/lib/mfa'

let _resend: Resend | null = null
function getResend() {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY!)
  return _resend
}


export async function POST(request: NextRequest) {
  const body = await request.json()
  const { postId, fromInngest } = body

  if (!postId) {
    return NextResponse.json({ error: 'postId is required' }, { status: 400 })
  }

  // When called from Inngest, use service role (no session cookie)
  // When called directly, verify user session
  let userId: string

  if (fromInngest) {
    // Atomic claim. Two independent schedulers can call this with the same
    // postId around the same moment (Inngest's own publishScheduledPost, and
    // the GitHub Actions backstop cron) -- `if (post.published_at) return 409`
    // was a read-then-act check, not a lock, so both could read null before
    // either wrote and both would call publishToAll for the same post. This
    // is a conditional UPDATE instead: only the caller whose UPDATE actually
    // matches a row gets to proceed. A short staleness window lets a
    // genuinely abandoned claim (the process that claimed it crashed before
    // finishing) be retried rather than stuck forever, without reopening the
    // race for two callers arriving within the same moment.
    const staleBefore = new Date(Date.now() - 3 * 60_000).toISOString()
    const { data: claimedRows, error: claimError } = await getSupabaseAdmin()
      .from('posts')
      .update({ publish_claimed_at: new Date().toISOString() })
      .eq('id', postId)
      .eq('status', 'scheduled')
      .or(`publish_claimed_at.is.null,publish_claimed_at.lt.${staleBefore}`)
      .select('id, user_id, content, platforms, destinations, status, published_at, workspace_id, media_urls, scheduled_at, metadata, platform_post_ids, recurrence_parent_id')

    if (claimError) {
      console.error('[PUBLISH-CLAIM] claim query failed:', claimError.message)
      return NextResponse.json({ error: 'Claim failed' }, { status: 500 })
    }
    if (!claimedRows || claimedRows.length === 0) {
      // Not in 'scheduled' state (already published/failed/partial) or
      // another caller claimed it within the staleness window. Either way,
      // this call must not publish again -- callers already treat 409 as
      // "someone else handled it."
      return NextResponse.json({ error: 'Already published' }, { status: 409 })
    }
    const post = claimedRows[0]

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

    userId = post.user_id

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
      return NextResponse.json({ status: repair.status, repaired: true })
    }

    // Whose accounts this goes to: the workspace owner's. A team member's
    // post carries the team member's user_id, and publishing with that found
    // none of the owner's accounts. Personal accounts have workspace_id = null.
    const { ownerId: accountOwnerId, accountWorkspaceId } =
      await accountScopeFor(getSupabaseAdmin(), post.workspace_id, userId)

    // Media URLs without attribution strings (Unsplash credit lines), and the
    // post's own choices such as YouTube's visibility (lib/publish/post-inputs.ts).
    const imageMediaUrls = postMediaUrls(post.media_urls)
    const publishOptions = await publishOptionsFor(getSupabaseAdmin(), post, { ownerId: accountOwnerId, accountWorkspaceId })

    // Actually publish to platforms
    const destinations = post.destinations || {}
    const results = await publishToAll(accountOwnerId, post.platforms, post.content, destinations, accountWorkspaceId, {}, imageMediaUrls, publishOptions)
    const allFailed  = results.every(r => !r.success)
    const someFailed = results.some(r => !r.success)

    const platformPostIds: Record<string, string> = {}
    const platformErrors: Record<string, string> = {}
    results.forEach(r => {
      if (r.success && r.postId) platformPostIds[r.platform] = r.postId
      if (!r.success && r.error) platformErrors[r.platform] = r.error
    })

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
      results.every(r => r.retryable) &&
      attemptsNow < MAX_PUBLISH_ATTEMPTS
    ) {
      const retryAt = new Date(Date.now() + retryDelayMs(attemptsNow))

      const { error: requeueError } = await getSupabaseAdmin()
        .from('posts')
        .update({
          status:          'scheduled',
          scheduled_at:    retryAt.toISOString(),
          platform_errors: platformErrors,
          metadata: {
            ...((post.metadata as Record<string, unknown> | null) ?? {}),
            publish_attempts:   attemptsNow,
            last_publish_error: Object.values(platformErrors)[0] ?? null,
            original_scheduled_at:
              (post.metadata as Record<string, unknown> | null)?.original_scheduled_at
              ?? post.scheduled_at,
          },
        })
        .eq('id', postId)
        .eq('status', 'scheduled')   // only requeue if nothing else claimed it

      if (requeueError) {
        // Could not requeue — fall through and mark failed rather than leaving
        // the post in a state nothing will ever pick up again.
        console.error('[PUBLISH-RETRY] requeue failed, falling through to failed:', requeueError.message)
      } else {
        await inngest.send({
          name: 'post/scheduled',
          data: { postId, scheduledAt: retryAt.toISOString() },
        }).catch(err => console.error('[PUBLISH-RETRY] inngest.send failed:', err))

        console.log(
          `[PUBLISH-RETRY] Post ${postId} hit a transient failure ` +
          `(attempt ${attemptsNow}/${MAX_PUBLISH_ATTEMPTS}) — requeued for ${retryAt.toISOString()}`
        )
        return NextResponse.json({
          status:   'retrying',
          attempt:  attemptsNow,
          retryAt:  retryAt.toISOString(),
          errors:   platformErrors,
        })
      }
    }

    const finalStatusInngest = allFailed ? 'failed' : someFailed ? 'partial' : 'published'
    console.log('[STATUS-UPDATE] Setting post', postId, '→', finalStatusInngest)

    // Step 1: platform_post_ids FIRST (synchronous) — this is the idempotency key.
    // If a retry happens after this write, the inner guard will see these IDs and skip,
    // preventing double-posts even if the status update below fails.
    if (Object.keys(platformPostIds).length > 0) {
      const { error: pidError } = await getSupabaseAdmin()
        .from('posts')
        .update({ platform_post_ids: platformPostIds })
        .eq('id', postId)
      if (pidError) console.warn('[STATUS-UPDATE] platform_post_ids write failed (non-fatal):', pidError.message)
      else console.log('[STATUS-UPDATE] platform_post_ids saved for post', postId)
    }

    if (Object.keys(platformErrors).length > 0) {
      getSupabaseAdmin()
        .from('posts')
        .update({ platform_errors: platformErrors })
        .eq('id', postId)
        .then(({ error }) => {
          if (error) console.warn('[STATUS-UPDATE] platform_errors write skipped (non-fatal):', error.message)
        })
    }

    // Step 2: Update status with retries.
    // publishedOk=true tells Inngest the post was sent to the platform even if this returns 500,
    // so Inngest will NOT call the fail route.
    let statusError: Error | null = null
    for (let attempt = 1; attempt <= 3; attempt++) {
      const { error } = await getSupabaseAdmin()
        .from('posts')
        .update({
          status:       finalStatusInngest,
          published_at: allFailed ? null : new Date().toISOString(),
        })
        .eq('id', postId)
      if (!error) {
        statusError = null
        if (!allFailed) {
          recordFunnel(getSupabaseAdmin(), post.user_id, 'post_published', {
            platforms: (post.platforms ?? []).join(','),
            count: (post.platforms ?? []).length,
            source: 'scheduled',
          })
        }
        console.log(`[STATUS-UPDATE] Status set → ${finalStatusInngest} for post ${postId} (attempt ${attempt})`)
        break
      }
      statusError = new Error(error.message)
      console.warn(`[STATUS-UPDATE] Attempt ${attempt} failed:`, error.message)
      if (attempt < 3) await new Promise(r => setTimeout(r, 300 * attempt))
    }

    if (statusError) {
      console.error('[STATUS-UPDATE] All 3 attempts failed for post', postId, statusError.message)
      // publishedOk: true tells Inngest the post was sent — do NOT mark as failed.
      // Inngest will retry; on retry the platform_post_ids guard will catch it and skip.
      return NextResponse.json({
        publishedOk: !allFailed,
        error: 'Status update failed after 3 attempts',
        detail: statusError.message,
        status: finalStatusInngest,
      }, { status: 500 })
    }

    // Some platforms went out and every failure was a "try again shortly" one
    // (a platform still processing a video, a busy API). Retry just those
    // platforms in a few minutes instead of waiting for someone to press
    // Retry (retryPartialPost in lib/inngest.ts, Dec 15, 2026).
    if (someFailed && !allFailed && results.filter(r => !r.success).every(r => r.retryable)) {
      await inngest.send({ name: 'post/retry-failed', data: { postId, attempt: 1 } })
        .catch(err => console.error('[PUBLISH-RETRY] partial retry send failed:', err))
    }

    // First-post credit trigger + streak update
    await handleFirstPostCredits(userId)
    if (!allFailed) await updateStreak(userId)

    // Emit analytics fetch event for Bluesky/Mastodon posts
    if (!allFailed) {
      const analyticsPlatforms = results.filter(r => r.success && (r.platform === 'bluesky' || r.platform === 'mastodon'))
      if (analyticsPlatforms.length > 0) {
        await inngest.send({ name: 'post/published', data: { postId, userId, platformPostIds } }).catch(() => {})
      }
    }

    // Send post published success email (non-fatal)
    if (!allFailed) {
      try {
        const { data: notifSettings } = await getSupabaseAdmin()
          .from('user_settings')
          .select('notification_prefs')
          .eq('user_id', userId)
          .single()

        const prefs = (notifSettings?.notification_prefs ?? {}) as Record<string, boolean>

        if (prefs.post_published !== false) {
          const { data: authUser } = await getSupabaseAdmin().auth.admin.getUserById(userId)
          if (authUser?.user?.email) {
            const successfulPlatforms = results
              .filter(r => r.success)
              .map(r => r.platform)
              .join(', ')

            const postContent = post.content || ''
            const postPreview = postContent.substring(0, 100) + (postContent.length > 100 ? '...' : '')

            await logIfRejected('api/posts/publish:300', getResend().emails.send({
              from: 'SocialMate <notifications@socialmate.studio>',
              replyTo: REPLY_TO,
              to: authUser.user.email,
              subject: `Your post is live ✓`,
              html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
                  <div style="background: #f0fdf4; border-left: 4px solid #22c55e; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
                    <h2 style="margin: 0 0 8px; color: #15803d; font-size: 18px;">Your post is live ✓</h2>
                    <p style="margin: 0; color: #166534; font-size: 14px;">Published to: <strong>${successfulPlatforms}</strong></p>
                  </div>
                  ${postPreview ? `<p style="color: #374151; font-size: 14px; background: #f9fafb; padding: 12px; border-radius: 6px; border: 1px solid #e5e7eb;">"${postPreview}"</p>` : ''}
                  <p style="color: #6b7280; font-size: 13px;">💡 Tip: Engage with replies in the first 30 minutes — the algorithm rewards early engagement.</p>
                  <a href="https://socialmate.studio/queue" style="display: inline-block; background: #000; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-size: 14px; margin-top: 8px;">View in Queue →</a>
                  <p style="color: #9ca3af; font-size: 11px; margin-top: 20px;">To disable these emails, go to Settings → Notifications.</p>
                </div>
              `
            }))
          }
        }
      } catch (emailErr) {
        console.error('[PUBLISH] post published email failed (non-fatal):', emailErr)
      }
    }

    if (!allFailed && post.workspace_id) {
      logActivity({
        workspace_id: post.workspace_id,
        user_id:      userId,
        action:       'post_published',
        entity_type:  'post',
        entity_id:    postId,
        metadata:     { platforms: post.platforms, status: allFailed ? 'failed' : someFailed ? 'partial' : 'published' },
      })
    }

    // Outbound webhooks — non-fatal, fire-and-forget
    // after() keeps the function alive until delivery finishes. A bare promise
    // left running past the response can be frozen with it, and the user's
    // endpoint never hears about the post (found Nov 13, 2026).
    try {
      const webhookUser  = userId
      const webhookEvent = allFailed ? 'post.failed' : 'post.published'
      const webhookBody  = {
        post_id:      postId,
        content:      post.content,
        platforms:    post.platforms,
        published_at: new Date().toISOString(),
      }
      after(() => dispatchWebhook(webhookUser, webhookEvent, webhookBody).catch(() => {}))
    } catch {}

    return NextResponse.json({
      success: !allFailed,
      results,
      status: allFailed ? 'failed' : someFailed ? 'partial' : 'published',
    })

  } else {
    // Direct call — verify session
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet) => {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { user } } = await getSignedInUser(supabase)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    userId = user.id

    const { data: post, error } = await supabase
      .from('posts')
      .select('id, user_id, content, platforms, destinations, status, published_at, workspace_id, media_urls, metadata, recurrence_parent_id')
      .eq('id', postId)
      .eq('user_id', userId)
      .single()

    if (error || !post) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 })
    }

    if (post.published_at) {
      return NextResponse.json({ error: 'Already published' }, { status: 409 })
    }

    const { ownerId: accountOwnerId, accountWorkspaceId } =
      await accountScopeFor(getSupabaseAdmin(), post.workspace_id, userId)

    const imageMediaUrls2 = postMediaUrls(post.media_urls)
    const publishOptions2 = await publishOptionsFor(getSupabaseAdmin(), post, { ownerId: accountOwnerId, accountWorkspaceId })

    const destinations = post.destinations || {}
    const results = await publishToAll(accountOwnerId, post.platforms, post.content, destinations, accountWorkspaceId, {}, imageMediaUrls2, publishOptions2)
    const allFailed  = results.every(r => !r.success)
    const someFailed = results.some(r => !r.success)

    const platformPostIds: Record<string, string> = {}
    const platformErrors: Record<string, string> = {}
    results.forEach(r => {
      if (r.success && r.postId) platformPostIds[r.platform] = r.postId
      if (!r.success && r.error) platformErrors[r.platform] = r.error
    })

    const finalStatus = allFailed ? 'failed' : someFailed ? 'partial' : 'published'
    console.log('[publish] Setting post', postId, '→', finalStatus)

    // Step 1: Status + published_at ONLY (critical — never mix with platform_post_ids)
    const { error: statusError } = await getSupabaseAdmin()
      .from('posts')
      .update({
        status:       finalStatus,
        published_at: allFailed ? null : new Date().toISOString(),
      })
      .eq('id', postId)

    if (statusError) {
      console.error('[publish] CRITICAL: status update failed:', statusError)
    } else {
      console.log('[publish] Status confirmed →', finalStatus, 'for post', postId)
    }

    // Step 2: platform_post_ids separately (non-critical, column may not exist)
    if (Object.keys(platformPostIds).length > 0) {
      getSupabaseAdmin()
        .from('posts')
        .update({ platform_post_ids: platformPostIds })
        .eq('id', postId)
        .then(({ error }) => {
          if (error) console.warn('[publish] platform_post_ids skipped (non-fatal):', error.message)
        })
    }

    if (Object.keys(platformErrors).length > 0) {
      getSupabaseAdmin()
        .from('posts')
        .update({ platform_errors: platformErrors })
        .eq('id', postId)
        .then(({ error }) => {
          if (error) console.warn('[publish] platform_errors skipped (non-fatal):', error.message)
        })
    }

    await handleFirstPostCredits(userId)
    if (!allFailed) await updateStreak(userId)

    // Emit analytics fetch event for Bluesky/Mastodon posts
    if (!allFailed) {
      const analyticsPlatforms = results.filter(r => r.success && (r.platform === 'bluesky' || r.platform === 'mastodon'))
      if (analyticsPlatforms.length > 0) {
        await inngest.send({ name: 'post/published', data: { postId, userId, platformPostIds } }).catch(() => {})
      }
    }

    // Send post published success email for direct (Post Now) publishes
    if (!allFailed) {
      try {
        const { data: notifSettings } = await getSupabaseAdmin()
          .from('user_settings')
          .select('notification_prefs')
          .eq('user_id', userId)
          .single()

        const prefs = (notifSettings?.notification_prefs ?? {}) as Record<string, boolean>

        if (prefs.post_published !== false) {
          const { data: authUser } = await getSupabaseAdmin().auth.admin.getUserById(userId)
          if (authUser?.user?.email) {
            const successfulPlatforms = results
              .filter(r => r.success)
              .map(r => r.platform)
              .join(', ')

            const postContent = post.content || ''
            const postPreview = postContent.substring(0, 100) + (postContent.length > 100 ? '...' : '')

            await logIfRejected('api/posts/publish:486', getResend().emails.send({
              from: 'SocialMate <notifications@socialmate.studio>',
              replyTo: REPLY_TO,
              to: authUser.user.email,
              subject: `Your post is live ✓`,
              html: `
                <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
                  <div style="background: #f0fdf4; border-left: 4px solid #22c55e; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
                    <h2 style="margin: 0 0 8px; color: #15803d; font-size: 18px;">Your post is live ✓</h2>
                    <p style="margin: 0; color: #166534; font-size: 14px;">Published to: <strong>${successfulPlatforms}</strong></p>
                  </div>
                  ${postPreview ? `<p style="color: #374151; font-size: 14px; background: #f9fafb; padding: 12px; border-radius: 6px; border: 1px solid #e5e7eb;">"${postPreview}"</p>` : ''}
                  <p style="color: #6b7280; font-size: 13px;">💡 Tip: Engage with replies in the first 30 minutes — the algorithm rewards early engagement.</p>
                  <a href="https://socialmate.studio/queue" style="display: inline-block; background: #000; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-size: 14px; margin-top: 8px;">View in Queue →</a>
                  <p style="color: #9ca3af; font-size: 11px; margin-top: 20px;">To disable these emails, go to Settings → Notifications.</p>
                </div>
              `
            })).catch(emailErr => {
              console.error('[PUBLISH] post published email failed (non-fatal):', emailErr)
            })
          }
        }
      } catch (emailErr) {
        console.error('[PUBLISH] post published email failed (non-fatal):', emailErr)
      }
    }

    if (!allFailed && post.workspace_id) {
      logActivity({
        workspace_id: post.workspace_id,
        user_id:      userId,
        action:       'post_published',
        entity_type:  'post',
        entity_id:    postId,
        metadata:     { platforms: post.platforms, status: finalStatus },
      })
    }

    // Outbound webhooks — non-fatal, fire-and-forget
    // after() keeps the function alive until delivery finishes. A bare promise
    // left running past the response can be frozen with it, and the user's
    // endpoint never hears about the post (found Nov 13, 2026).
    try {
      const webhookUser  = userId
      const webhookEvent = allFailed ? 'post.failed' : 'post.published'
      const webhookBody  = {
        post_id:      postId,
        content:      post.content,
        platforms:    post.platforms,
        published_at: new Date().toISOString(),
      }
      after(() => dispatchWebhook(webhookUser, webhookEvent, webhookBody).catch(() => {}))
    } catch {}

    return NextResponse.json({
      success: !allFailed,
      results,
      status: finalStatus,
    })
  }
}

