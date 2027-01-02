import { textTooLongMessage } from '@/lib/post-length'
import { HASHTAGS_COST } from '@/lib/ai-tool-costs'
export const dynamic = 'force-dynamic'
// "Post now" gives the platforms 50 seconds between them (lib/publish/http.ts),
// then saves what came of it.
export const maxDuration = 90
import { NextRequest, NextResponse, after } from 'next/server'
import { dispatchWebhook } from '@/lib/webhooks'
import { supabaseForRequest } from '@/lib/request-supabase'
import { createClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { publishToAll } from '@/lib/publish'
import { inngest } from '@/lib/inngest'
import {
  scheduleHorizonFor, scheduleWindowLabel, scheduleUpgradeCopyFor, postLimitFor, postsUsedThisMonth, postLimitReachedBody,
} from '@/lib/post-limits'
import { resolveWorkspacePlan } from '@/lib/plan'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { recordFunnel } from '@/lib/usage'
import { countPublished } from '@/lib/post-activation'
import { emailLive, outcomeOf } from '@/lib/publish/outcome'
import { canCreatePosts, canManagePost, realWorkspaceId, requiresApproval, resolveWorkspaceAccess } from '@/lib/team-workspaces'
import { awaitingChannel, connectedPlatformsFor, missingConnections, notConnectedMessage } from '@/lib/connected-platforms'
import {
  metadataWithYouTubePrivacy, youtubePrivacyOf, youtubePrivacyProblem, youtubeTitleProblem, youtubeDescriptionProblem,
  youtubeDetailsInto, youtubeDetailsOf, YOUTUBE_NEEDS_VIDEO, YOUTUBE_NO_REPEAT, YOUTUBE_NO_AB,
} from '@/lib/youtube'
import { youtubePlanProblem } from '@/lib/youtube-limits'
import { firstVideo } from '@/lib/publish/video'
import { postMediaUrls } from '@/lib/publish/post-inputs'
import { getSignedInUser } from '@/lib/mfa'
import { pickAccounts, staleAccountMessage, withAccountPicks } from '@/lib/post-accounts'
import { telegramNotReady } from '@/lib/telegram-ready'
import { boosterBalanceOf } from '@/lib/x-booster'
import { waitsForClient, withClientReview } from '@/lib/client-link'
import { addReminder, REMINDER, splitReminder } from '@/lib/reminder'
import { REMINDER_NEEDS_MEDIA } from '@/lib/reminder-platform'
import { canPostToX, X_BOOSTER_HREF, X_NEEDS_PRO_OR_BOOSTER } from '@/lib/x-posting'


export async function POST(request: NextRequest) {
  // Cookies from the browser, or a bearer token from the MCP server
  // (lib/request-supabase.ts). Every check below runs the same either way.
  const { supabase, bearer } = await supabaseForRequest(request)

  try {
    const { data: { user } } = await getSignedInUser(supabase, bearer)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json()
    const {
      content, platforms, scheduledAt, destinations, draftId,
      workspaceId, selectedAccountIds,
      isRecurring, recurrenceRule, recurrenceEndDate,
      ab_test_id, ab_variant,
      tags, poll_data,
      youtubePrivacy,
    } = body
    // Saved as sent, so an Unsplash photo keeps its credit line; publishers get
    // only the files (postMediaUrls).
    const mediaUrls: string[] = Array.isArray(body.mediaUrls)
      ? body.mediaUrls.filter((u: unknown) => typeof u === 'string')
      : []

    if (!content?.trim()) return NextResponse.json({ error: 'Content is required' }, { status: 400 })
    if (!platforms?.length) return NextResponse.json({ error: 'Select at least one platform' }, { status: 400 })
    const tooLong = textTooLongMessage(content, platforms)
    if (tooLong) return NextResponse.json({ error: tooLong }, { status: 400 })

    if (platforms.includes(REMINDER) && postMediaUrls(mediaUrls).length === 0) return NextResponse.json({ error: REMINDER_NEEDS_MEDIA }, { status: 400 })

    // Who can watch the YouTube upload, as picked in Compose. Saved with the
    // post so the scheduled upload, a Retry and a recurring copy all use it.
    // The title and made-for-kids answer travel the same way.
    const privacyProblem = youtubePrivacyProblem(platforms, youtubePrivacy)
    if (privacyProblem) return NextResponse.json({ error: privacyProblem }, { status: 400 })
    const youtubeMetadata = youtubeDetailsInto(metadataWithYouTubePrivacy(null, platforms, youtubePrivacy), body)

    // What YouTube needs, checked before anything is saved or sent: a video, a
    // title and description it takes as written, and the same video once only.
    if (platforms.includes('youtube')) {
      const youtubeProblem =
        youtubeTitleProblem(platforms, body.youtubeTitle) ??
        youtubeDescriptionProblem(platforms, content) ??
        (firstVideo(mediaUrls) ? null : YOUTUBE_NEEDS_VIDEO) ??
        (scheduledAt && isRecurring ? YOUTUBE_NO_REPEAT : null) ??
        (ab_test_id ? YOUTUBE_NO_AB : null)
      if (youtubeProblem) return NextResponse.json({ error: youtubeProblem }, { status: 400 })
    }

    // Resolve workspace using admin client to bypass RLS
    let resolvedWorkspaceId = realWorkspaceId(workspaceId)
    if (!resolvedWorkspaceId) {
      const adminSupabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )

      const { data: personalWs } = await adminSupabase
        .from('workspaces')
        .select('id')
        .eq('owner_id', user.id)
        .eq('is_personal', true)
        .single()

      if (personalWs) {
        resolvedWorkspaceId = personalWs.id
      } else {
        const { data: newWs, error: wsError } = await adminSupabase
          .from('workspaces')
          .insert({
            owner_id:    user.id,
            name:        'Personal',
            is_personal: true,
            // Inherit the owner's plan. The webhook's syncWorkspacePlan runs an
            // UPDATE, so a user who subscribes BEFORE they ever compose has no
            // workspace row to update — and this one would otherwise be born
            // NULL, putting a paying subscriber back on free limits. See PR #579.
            plan:        await resolveWorkspacePlan(adminSupabase, user.id, null),
          })
          .select('id')
          .single()

        if (wsError) {
          console.error('Failed to create personal workspace:', wsError)
          return NextResponse.json({ error: 'Failed to initialize workspace', detail: wsError.message }, { status: 500 })
        }

        resolvedWorkspaceId = newWs?.id || null
      }
    }

    if (!resolvedWorkspaceId) {
      return NextResponse.json({ error: 'No workspace found. Please contact support.' }, { status: 400 })
    }

    // The caller's role here, and whose accounts this workspace posts to. In
    // a workspace someone else owns, the accounts are the owner's: publishing
    // with the caller's own id sent a team member's post looking for their own
    // LinkedIn, which they never connected. See lib/team-workspaces.ts.
    //
    // This also closes the gap where this route accepted any client-supplied
    // workspaceId and only enforced user_id on the row it writes.
    const access = await resolveWorkspaceAccess(getSupabaseAdmin(), user, resolvedWorkspaceId)
    if (!access) {
      return NextResponse.json({ error: "You don't have access to this workspace." }, { status: 403 })
    }
    if (!canCreatePosts(access.role)) {
      return NextResponse.json({ error: 'You have view-only access to this workspace.' }, { status: 403 })
    }
    const accountWorkspaceId = access.accountWorkspaceId

    // Every platform needs somewhere to go (an account, and a channel for
    // Discord and Telegram) before anything is saved or sent. This accepted a
    // platform nothing was connected to, saved the post as Scheduled and let it
    // fail at its time (lib/connected-platforms.ts).
    const found = await connectedPlatformsFor(getSupabaseAdmin(), access)
    const missing = found ? missingConnections(platforms, found.connected) : []
    if (found && missing.length > 0) {
      const noChannel = awaitingChannel(found.rows, access.accountWorkspaceId, missing)
      return NextResponse.json({ error: notConnectedMessage(missing, noChannel), notConnected: missing }, { status: 400 })
    }

    // The account for each platform is settled here and kept with the post. A
    // scheduled post used to forget it and go out from the newest account
    // (lib/post-accounts.ts). null: the lookup failed, and the publisher decides.
    const accounts = await pickAccounts(getSupabaseAdmin(), access, platforms, selectedAccountIds)
    if (accounts?.stale.length) {
      return NextResponse.json({ error: staleAccountMessage(accounts.stale) }, { status: 400 })
    }
    const accountPicks = accounts?.picks ?? {}
    const postMetadata = withAccountPicks(youtubeMetadata, accountPicks)

    // Get plan — resolved through the workspace this post is going into, not
    // the calling user's own user_settings. A team member posting into a
    // client workspace must be capped by that workspace's plan, not their own
    // personal free-tier default; a bare select here is the exact bug class
    // that cost the first paying customer their first session (PR #579).
    const plan = await resolveWorkspacePlan(getSupabaseAdmin(), user.id, resolvedWorkspaceId)

    // X on Free is paid for per post with an X Booster pack (lib/x-posting.ts).
    // Without one the post would save as Scheduled and fail at its time. A
    // failed lookup holds nothing back: the publisher checks again.
    if (platforms.includes('twitter') && plan === 'free') {
      const boosters = await boosterBalanceOf(getSupabaseAdmin(), access.ownerId)
      if (boosters !== null && !canPostToX(plan, boosters)) {
        // 400, not 403: Bulk reads a 403 with `upgrade` as "every row will fail".
        return NextResponse.json({
          error: X_NEEDS_PRO_OR_BOOSTER,
          upgrade: 'Get a pack or upgrade in Settings',
          upgradeHref: X_BOOSTER_HREF,
        }, { status: 400 })
      }
    }

    // Editor/Client roles submit for approval instead of publishing, wherever
    // the owner has an approval queue to review them in (paid plans). Checked
    // here, server-side, so a direct call cannot skip it (PR #667).
    if (requiresApproval(access.role, plan)) {
      return NextResponse.json({
        error: 'Your role requires posts to be submitted for approval, not published directly.',
        requiresApproval: true,
      }, { status: 403 })
    }

    // Scheduling window enforcement
    if (scheduledAt) {
      const scheduleDate  = new Date(scheduledAt)
      const now           = new Date()
      // Compose and the bulk scheduler let you pick the last allowed *date* at
      // any time, so the whole of that day is admitted here. This stopped at
      // exactly the window's end from this instant, so 9pm on the last offered day was
      // refused, with an error the composer showed as a toast reading "true".
      // The first engaged outside user hit it twice. A day of slack covers
      // every time zone the picker could be in.
      const maxDate       = new Date(scheduleHorizonFor(plan, now).getTime() + 24 * 60 * 60 * 1000)

      if (scheduleDate <= now) {
        return NextResponse.json({ error: 'Scheduled time must be in the future' }, { status: 400 })
      }

      if (scheduleDate > maxDate) {
        const label = scheduleWindowLabel(plan)
        return NextResponse.json({
          error: `Your ${plan} plan can only schedule up to ${label} in advance`,
          // Copy, like every other plan wall. It was a boolean, which the
          // composer rendered as the toast's whole message.
          upgrade: scheduleUpgradeCopyFor(plan),
          upgradeHref: '/pricing',
        }, { status: 403 })
      }
    }

    // Monthly post limit enforcement
    if (await postsUsedThisMonth(supabase, user.id) >= postLimitFor(plan)) {
      return NextResponse.json(postLimitReachedBody(plan), { status: 403 })
    }

    // YouTube uploads have a daily and monthly share per account. Refused here
    // so a post doesn't save as Scheduled and fail at its time; the publisher
    // enforces it again (lib/youtube-limits.ts).
    if (platforms.includes('youtube')) {
      const limitProblem = await youtubePlanProblem(
        getSupabaseAdmin(), access.ownerId, scheduledAt ? new Date(scheduledAt) : new Date(),
      )
      if (limitProblem) return NextResponse.json({ error: limitProblem }, { status: 400 })
    }

    const isScheduled = !!scheduledAt

    // The client approves this workspace's posts on their own page before they go
    // out (lib/client-link.ts). Not caught: a post that can't be checked isn't sent.
    const forClient = plan !== 'free' && await waitsForClient(getSupabaseAdmin(), access)

    // Asked now, while they are here: a refusal at the post's time reached people
    // the next morning, and none of them came back (lib/telegram-ready.ts).
    if (isScheduled && platforms.includes('telegram')) {
      const problem = await telegramNotReady(getSupabaseAdmin(), access, accountPicks.telegram?.id, destinations?.telegram)
      if (problem) return NextResponse.json({ error: problem }, { status: 400 })
    }

    // ── WAITING FOR THE CLIENT ─────────────────────────────────
    // Saved with everything a scheduled post has. Their yes schedules it, or
    // sends it at once when it has no time (lib/approvals.ts).
    if (forClient) {
      const { data: post, error: dbError } = await supabase
        .from('posts')
        .insert({
          user_id:              user.id,
          workspace_id:         resolvedWorkspaceId,
          content,
          platforms,
          status:               'pending_approval',
          approval_status:      'pending',
          scheduled_at:         scheduledAt || null,
          destinations:         destinations || {},
          is_recurring:         !!(isScheduled && isRecurring),
          recurrence_rule:      isScheduled && isRecurring && recurrenceRule ? recurrenceRule : null,
          recurrence_end_date:  isScheduled && isRecurring && recurrenceEndDate ? recurrenceEndDate : null,
          ab_test_id:           ab_test_id || null,
          ab_variant:           ab_variant || null,
          tags:                 Array.isArray(tags) && tags.length > 0 ? tags : null,
          poll_data:            poll_data || null,
          ...(mediaUrls?.length > 0 && { media_urls: mediaUrls }),
          metadata:             withClientReview(postMetadata),
        })
        .select('id')
        .single()
      if (dbError || !post) {
        console.error('Client review insert error:', dbError?.message)
        return NextResponse.json({ error: 'Failed to save post', detail: dbError?.message }, { status: 500 })
      }
      if (draftId) await removeSentDraft(user, draftId)
      return NextResponse.json({ success: true, postId: post.id, status: 'pending_approval', sentToClient: true })
    }

    // ── SCHEDULED PATH ─────────────────────────────────────────
    if (isScheduled) {
      const { data: post, error: dbError } = await supabase
        .from('posts')
        .insert({
          user_id:              user.id,
          workspace_id:         resolvedWorkspaceId,
          content,
          platforms,
          status:               'scheduled',
          scheduled_at:         scheduledAt,
          destinations:         destinations || {},
          is_recurring:         isRecurring ? true : false,
          recurrence_rule:      isRecurring && recurrenceRule ? recurrenceRule : null,
          recurrence_end_date:  isRecurring && recurrenceEndDate ? recurrenceEndDate : null,
          ab_test_id:           ab_test_id || null,
          ab_variant:           ab_variant || null,
          tags:                 Array.isArray(tags) && tags.length > 0 ? tags : null,
          poll_data:            poll_data || null,
          // In the insert, not a later update nothing waited for: the draft this
          // replaces is deleted next, and its copy of the media with it.
          ...(mediaUrls?.length > 0 && { media_urls: mediaUrls }),
          ...(postMetadata && { metadata: postMetadata }),
        })
        .select()
        .single()

      if (dbError || !post) {
        console.error('Scheduled post insert error:', { message: dbError?.message, code: dbError?.code })
        return NextResponse.json({ error: 'Failed to save post', detail: dbError?.message }, { status: 500 })
      }

      if (draftId) await removeSentDraft(user, draftId)

      // This is the ground truth for "did compose actually convert to a
      // scheduled post" — the client-side track('post_scheduled') call in
      // compose/page.tsx fired unconditionally at the top of handlePublish,
      // before the validation guard and before this request even went out, so
      // it recorded intent-to-click rather than success and could fire on a
      // request that never reaches here at all. This is the one place that
      // only runs once a post genuinely exists, and it also covers the thread
      // and A/B compose paths, which never called track() at all since they
      // route through this same endpoint.
      recordFunnel(getSupabaseAdmin(), user.id, 'post_scheduled', {
        platforms: platforms.join(','),
        count: platforms.length,
      })

      try {
        const inngestResult = await inngest.send({ name: 'post/scheduled', data: { postId: post.id, scheduledAt } })
        console.log('[INNGEST] post/scheduled sent for', post.id, 'at', scheduledAt, inngestResult)
      } catch (inngestErr) {
        console.error('[INNGEST] FAILED to send post/scheduled for post', post.id, '— post is saved but will NOT auto-publish:', inngestErr)
      }

      // ── ACTIVATION: first scheduled post milestone ──────────────────────────
      try {
        const { count: scheduledCount } = await supabase
          .from('posts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .in('status', ['scheduled', 'published'])

        if (scheduledCount === 1) {
          // Insert in-app notification
          await getSupabaseAdmin().from('notifications').insert({
            user_id: user.id,
            type:    'first_post',
            title:   '🎉 First post scheduled!',
            message: 'Your first post is on the calendar. Check your schedule to see it go live.',
            data:    { href: '/calendar' },
            is_read: false,
          })

          // Send activation email
          const { data: authUser } = await getSupabaseAdmin().auth.admin.getUserById(user.id)
          if (authUser?.user?.email) {
            const Resend = (await import('resend')).Resend
            const resend = new Resend(process.env.RESEND_API_KEY!)
            const scheduledDate = new Date(scheduledAt).toLocaleString('en-US', {
              weekday: 'long', month: 'long', day: 'numeric',
              hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
            })
            await logIfRejected('api/posts/create:262', resend.emails.send({
              from: 'Joshua @ SocialMate <hello@socialmate.studio>',
              replyTo: REPLY_TO,
              to:   authUser.user.email,
              subject: "🎉 Your first post is scheduled — you're officially a SocialMate creator",
              html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:600px;margin:0 auto;padding:32px 24px;">
    <!-- Header -->
    <div style="text-align:center;margin-bottom:32px;">
      <div style="display:inline-block;background:#f59e0b;width:48px;height:48px;border-radius:14px;line-height:48px;font-size:24px;text-align:center;">🎉</div>
    </div>
    <!-- Main card -->
    <div style="background:#111111;border:1px solid #222222;border-radius:20px;padding:32px;margin-bottom:24px;">
      <h1 style="color:#ffffff;font-size:24px;font-weight:800;margin:0 0 12px;letter-spacing:-0.5px;">
        You're officially a SocialMate creator.
      </h1>
      <p style="color:#9ca3af;font-size:15px;line-height:1.6;margin:0 0 20px;">
        Your first post is scheduled and on its way — that's the hardest step, and you just did it.
      </p>
      <!-- Scheduled info -->
      <div style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;padding:16px;margin-bottom:24px;">
        <p style="color:#6b7280;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;margin:0 0 6px;">Goes live</p>
        <p style="color:#f59e0b;font-size:15px;font-weight:700;margin:0;">${scheduledDate}</p>
      </div>
      <!-- What to do next -->
      <p style="color:#d1d5db;font-size:14px;font-weight:700;margin:0 0 12px;">What to do next:</p>
      <div style="space-y:8px;">
        <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:10px;">
          <span style="color:#f59e0b;font-size:16px;flex-shrink:0;">✦</span>
          <p style="color:#9ca3af;font-size:14px;margin:0;line-height:1.5;">Try <strong style="color:#e5e7eb;">AI Hashtag Suggestions</strong> in Compose — click the # button to get 12 suggestions for your next post (${HASHTAGS_COST} credits).</p>
        </div>
        <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:10px;">
          <span style="color:#f59e0b;font-size:16px;flex-shrink:0;">✦</span>
          <p style="color:#9ca3af;font-size:14px;margin:0;line-height:1.5;">Schedule 3–5 more posts this week — consistency is what builds an audience.</p>
        </div>
        <div style="display:flex;align-items:flex-start;gap:10px;">
          <span style="color:#f59e0b;font-size:16px;flex-shrink:0;">✦</span>
          <p style="color:#9ca3af;font-size:14px;margin:0;line-height:1.5;">On Pro, <strong style="color:#e5e7eb;">SOMA</strong> turns your notes into a week of posts.</p>
        </div>
      </div>
    </div>
    <!-- CTA -->
    <div style="text-align:center;margin-bottom:24px;">
      <a href="https://socialmate.studio/calendar"
         style="display:inline-block;background:#f59e0b;color:#000000;font-weight:800;font-size:14px;padding:14px 28px;border-radius:12px;text-decoration:none;letter-spacing:-0.2px;">
        View your calendar →
      </a>
    </div>
    <!-- Footer -->
    <p style="color:#4b5563;font-size:12px;text-align:center;margin:0;">
      You're receiving this because you just scheduled your first post on SocialMate.<br>
      <a href="https://socialmate.studio/settings?tab=Notifications" style="color:#6b7280;">Manage email preferences</a>
    </p>
  </div>
</body>
</html>`,
            })).catch((err: any) => console.warn('[activation-email] non-fatal:', err?.message))
          }
        }
      } catch (activationErr) {
        console.warn('[activation] non-fatal first-post check failed:', activationErr)
      }
      // ────────────────────────────────────────────────────────────────────────

      return NextResponse.json({ success: true, postId: post.id, status: 'scheduled' })
    }

    // ── POST NOW PATH ───────────────────────────────────────────
    // Publish to platforms first, then insert with the correct final status.
    // This eliminates the "insert as draft → update to published" race condition.
    const accountIds = accounts
      ? Object.fromEntries(Object.entries(accountPicks).map(([platform, pick]) => [platform, pick.id]))
      : (selectedAccountIds || {})
    // An Instagram reminder becomes a post of its own, ready now (lib/reminder.ts).
    const { rest, reminder } = splitReminder(platforms)
    const makeReminder = (of: string) => addReminder(getSupabaseAdmin(), {
      id: of, user_id: user.id, workspace_id: resolvedWorkspaceId, content, media_urls: mediaUrls, metadata: postMetadata,
    })
    if (rest.length === 0) {
      const reminderId = await makeReminder(crypto.randomUUID())
      if (draftId) await removeSentDraft(user, draftId)
      return NextResponse.json({ success: true, postId: reminderId, status: 'reminded', reminderId })
    }
    const results    = await publishToAll(
      access.ownerId, rest, content, destinations || {}, accountWorkspaceId, accountIds, postMediaUrls(mediaUrls),
      youtubeMetadata ? { youtubePrivacy: youtubePrivacyOf(youtubeMetadata), youtubeDetails: youtubeDetailsOf(youtubeMetadata) } : {},
    )
    const outcome   = outcomeOf(results)
    const allFailed = outcome.status === 'failed'

    // Insert once with the correct status — no update step needed
    const { data: post, error: dbError } = await supabase
      .from('posts')
      .insert({
        user_id:      user.id,
        workspace_id: resolvedWorkspaceId,
        content,
        platforms:    rest,
        status:       outcome.status,
        published_at: allFailed ? null : new Date().toISOString(),
        destinations: destinations || {},
        tags:         Array.isArray(tags) && tags.length > 0 ? tags : null,
        poll_data:    poll_data || null,
        // With the row, not in a write after it: these are what keep Retry from
        // sending to a platform that already has the post.
        platform_post_ids: allFailed ? null : outcome.ids,
        platform_errors:   Object.keys(outcome.errors).length > 0 ? outcome.errors : null,
        // Retry sends the saved media. Without it a failed Post now could never
        // go out again: YouTube needs its video, and others lost their picture.
        ...(mediaUrls?.length > 0 && { media_urls: mediaUrls }),
        ...(postMetadata && { metadata: postMetadata }),
      })
      .select('id')
      .single()

    if (dbError || !post) {
      console.error('Post Now insert error:', { message: dbError?.message, code: dbError?.code })
      // Post was published on platforms but couldn't be tracked — still return success
      return NextResponse.json({ success: !allFailed, results, status: outcome.status })
    }

    console.log('[publish] Inserted post', post.id, '→', outcome.status)

    // The rest is out, so a reminder that can't be saved is said, not thrown.
    let reminderId: string | null = null
    if (reminder && !allFailed) {
      reminderId = await makeReminder(post.id).catch(err => { console.error('[create] Instagram reminder not saved:', err?.message); return null })
    }

    if (draftId && !allFailed) await removeSentDraft(user, draftId)

    // Outbound webhooks, as the scheduled path in /api/posts/publish sends them.
    // Post Now never did, so a user's endpoint only heard about scheduled posts
    // (found Nov 13, 2026, from a user asking why theirs was silent).
    try {
      const webhookEvent = allFailed ? 'post.failed' : 'post.published'
      const webhookBody  = { post_id: post.id, content, platforms: rest, published_at: new Date().toISOString() }
      after(() => dispatchWebhook(user.id, webhookEvent, webhookBody).catch(() => {}))
    } catch {}

    if (!allFailed) {
      const sent = { user_id: user.id, content }
      await countPublished(getSupabaseAdmin(), sent, outcome)
      if (outcome.ids.bluesky || outcome.ids.mastodon) {
        await inngest.send({
          name: 'post/published',
          data: { postId: post.id, userId: user.id, platformPostIds: outcome.ids },
        }).catch(err => console.error('Failed to send post/published event:', err))
      }
      await emailLive(getSupabaseAdmin(), sent, outcome)
    }

    return NextResponse.json({
      success: !allFailed,
      postId:  post.id,
      results,
      status:  outcome.status,
      ...(reminder && !allFailed && { reminderId }),
    })

  } catch (err: any) {
    console.error('Post create route error:', err)
    return NextResponse.json({ error: 'Failed to save post', detail: err?.message }, { status: 500 })
  }
}

/**
 * The post Compose was editing is removed once its replacement exists, so it
 * does not linger as a duplicate (or go out twice, for a scheduled one). Only
 * unsent posts, and only ones the sender may manage: their own, or a teammate's in a workspace they own or
 * administer (Compose opens those for owners and admins).
 */
async function removeSentDraft(user: { id: string; email?: string | null }, draftId: string) {
  const admin = getSupabaseAdmin()
  const { data: draft, error } = await admin
    .from('posts')
    .select('id, user_id, workspace_id, status')
    .eq('id', draftId)
    .maybeSingle()
  if (error) { console.warn('[posts/create] draft lookup failed:', error.message); return }
  // Compose also edits scheduled posts (Queue's Edit), so any unsent status
  // goes; a published record is history and stays.
  if (!draft || ['published', 'partial'].includes(draft.status as string)) return
  if (!(await canManagePost(admin, user, draft))) return
  const { error: delErr } = await admin.from('posts').delete().eq('id', draftId)
  if (delErr) console.warn('[posts/create] sent draft not removed:', delErr.message)
}
