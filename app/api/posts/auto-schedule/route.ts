export const dynamic = 'force-dynamic'
export const maxDuration = 60
import { NextRequest, NextResponse } from 'next/server'
import { supabaseForRequest } from '@/lib/request-supabase'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { inngest } from '@/lib/inngest'
import { getSignedInUser } from '@/lib/mfa'
import { waitsForClient, withClientReview } from '@/lib/client-link'
import { isValidTimeZone } from '@/lib/campaigns'
import { PLAN_SMART_QUEUE_DAYS, resolveWorkspacePlan } from '@/lib/plan'
import { postLimitFor, postsUsedThisMonth } from '@/lib/post-limits'
import { canCreatePosts, realWorkspaceId, requiresApproval, resolveWorkspaceAccess } from '@/lib/team-workspaces'
import { connectedPlatformsFor } from '@/lib/connected-platforms'
import { accountPicksOf, accountRowsFor, chooseAccounts, matchPicks, withAccountPicks } from '@/lib/post-accounts'
import { youtubePlanProblem } from '@/lib/youtube-limits'
import { recordFunnel } from '@/lib/usage'
import { draftsIn, fillSlots, groupReasons, whyNotYet, type SmartDraft } from '@/lib/smart-queue'

/**
 * POST { workspaceId?, timeZone? }: Smart Queue. Gives the caller's drafts in
 * this workspace an open time each (lib/smart-queue.ts has the rules) and
 * queues them. A draft that can't go out, or doesn't fit, stays a draft and
 * the answer says why:
 *   { scheduled, days, posts: [{ id, scheduled_at }], left: [{ why, count }] }
 */

/** More drafts than two weeks or a month has room for. */
const MAX_DRAFTS = 500
const DAY_MS = 86_400_000

export async function POST(request: NextRequest) {
  const { supabase, bearer } = await supabaseForRequest(request)
  const { data: { user } } = await getSignedInUser(supabase, bearer)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = getSupabaseAdmin()
  const body = (await request.json().catch(() => null)) as { workspaceId?: unknown; timeZone?: unknown } | null

  let workspaceId = realWorkspaceId(typeof body?.workspaceId === 'string' ? body.workspaceId : null)
  if (!workspaceId) {
    const { data: own, error } = await admin
      .from('workspaces').select('id').eq('owner_id', user.id).eq('is_personal', true).limit(1).maybeSingle()
    if (error) console.warn('[smart-queue] personal workspace lookup failed:', error.message)
    workspaceId = (own?.id as string | undefined) ?? null
  }
  if (!workspaceId) return NextResponse.json({ error: 'No workspace found. Reload the page and try again.' }, { status: 400 })

  const access = await resolveWorkspaceAccess(admin, user, workspaceId)
  if (!access) return NextResponse.json({ error: "You don't have access to this workspace." }, { status: 403 })
  if (!canCreatePosts(access.role)) {
    return NextResponse.json({ error: 'You have view-only access to this workspace.' }, { status: 403 })
  }

  // The plan of the workspace the posts go into, through the one helper that
  // reads it right. This read workspaces.plan by itself before.
  const plan = await resolveWorkspacePlan(admin, user.id, workspaceId)
  if (plan === 'free') return NextResponse.json({ error: 'upgrade_required', plan }, { status: 403 })
  if (requiresApproval(access.role, plan)) {
    return NextResponse.json({
      error: 'Your posts here go to the workspace owner for approval first. Open a draft and submit it.',
      requiresApproval: true,
    }, { status: 403 })
  }

  // The client approves posts here first: the same times, but each one waits (lib/client-link.ts).
  let forClient = false
  try {
    forClient = await waitsForClient(admin, access)
  } catch (err) {
    console.error('[smart-queue]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Your schedule could not be read. Try again in a moment.' }, { status: 500 })
  }

  const { data: settings, error: settingsError } = await admin
    .from('user_settings')
    .select('scheduling_window_start, scheduling_window_end, timezone')
    .eq('user_id', user.id)
    .maybeSingle()
  if (settingsError) console.warn('[smart-queue] settings lookup failed:', settingsError.message)

  // The browser knows the person's zone; the saved one is for a caller that
  // doesn't send it.
  const timeZone = isValidTimeZone(body?.timeZone) ? body.timeZone
    : isValidTimeZone(settings?.timezone) ? settings.timezone : 'UTC'
  if (settings && timeZone !== settings.timezone) {
    const { error } = await admin.from('user_settings').update({ timezone: timeZone }).eq('user_id', user.id)
    if (error) console.warn('[smart-queue] time zone not saved:', error.message)
  }

  const { data, error: draftsError } = await admin
    .from('posts')
    .select('id, content, platforms, media_urls, metadata')
    .eq('user_id', user.id)
    .eq('status', 'draft')
    .or(draftsIn(access))
    .order('created_at', { ascending: true })
    .limit(MAX_DRAFTS)
  if (draftsError) {
    console.error('[smart-queue] drafts query failed:', draftsError.message)
    return NextResponse.json({ error: 'Your drafts could not be read. Try again in a moment.' }, { status: 500 })
  }
  const drafts = (data ?? []) as SmartDraft[]
  if (drafts.length === 0) return NextResponse.json({ scheduled: 0, days: 0, posts: [], left: [] })

  const days    = PLAN_SMART_QUEUE_DAYS[plan]
  const now     = new Date()
  const horizon = new Date(now.getTime() + (days + 2) * DAY_MS)
  const platforms = Array.from(new Set(drafts.flatMap(d => d.platforms ?? [])))
  const [found, accounts, used, taken] = await Promise.all([
    connectedPlatformsFor(admin, access),
    accountRowsFor(admin, access, platforms),
    postsUsedThisMonth(admin, user.id),
    // Everything already due in this workspace, whoever wrote it.
    admin
      .from('posts')
      .select('platforms, scheduled_at')
      .or(access.isPersonal
        ? `user_id.eq.${access.ownerId},workspace_id.eq.${access.workspaceId}`
        : `workspace_id.eq.${access.workspaceId}`)
      .in('status', ['scheduled', 'pending_approval'])
      .gte('scheduled_at', now.toISOString())
      .lte('scheduled_at', horizon.toISOString())
      .order('scheduled_at', { ascending: true })
      .limit(1000),
  ])
  if (taken.error) {
    // Without this the drafts could land on top of posts already due.
    console.error('[smart-queue] scheduled posts query failed:', taken.error.message)
    return NextResponse.json({ error: 'Your schedule could not be read. Try again in a moment.' }, { status: 500 })
  }

  const reasons: string[] = []
  const checks = {
    connected: found?.connected ?? null, rows: found?.rows ?? [], accountWorkspaceId: access.accountWorkspaceId, accounts,
  }
  const limit = postLimitFor(plan)
  let room = Math.max(0, limit - used)
  const ready: SmartDraft[] = []
  for (const draft of drafts) {
    const why = whyNotYet(draft, checks)
    if (why) reasons.push(why)
    else if (room <= 0) reasons.push(`past your ${limit.toLocaleString('en-US')} posts this month`)
    else { ready.push(draft); room-- }
  }

  const { slots, noRoom } = fillSlots(
    ready.map(d => ({ id: d.id, platforms: d.platforms ?? [] })),
    taken.data ?? [],
    { now, timeZone, days, start: settings?.scheduling_window_start, end: settings?.scheduling_window_end },
  )
  for (const _ of noRoom) reasons.push(`no open time in the next ${days} days`)

  const byId = new Map(ready.map(d => [d.id, d]))
  const saved: { id: string; scheduled_at: string }[] = []

  /** Draft to scheduled, only if it is still a draft. Says why when it isn't saved. */
  const save = async (slot: { id: string; at: Date }): Promise<string | null> => {
    const draft = byId.get(slot.id)!
    const mine  = draft.platforms ?? []
    // YouTube's daily share counts what is already scheduled, this run's posts
    // included, so these are saved one at a time.
    if (mine.includes('youtube') && await youtubePlanProblem(admin, access.ownerId, slot.at)) {
      return "past YouTube's daily or monthly share"
    }
    // The account each platform goes out from is settled now and kept with the
    // post, as it is for any scheduled post (lib/post-accounts.ts).
    const metadata = accounts
      ? withAccountPicks(draft.metadata, chooseAccounts(mine, matchPicks(accountPicksOf(draft.metadata), accounts).ids, accounts).picks)
      : draft.metadata ?? null
    const { data: rows, error } = await admin
      .from('posts')
      .update({
        scheduled_at: slot.at.toISOString(), workspace_id: access.workspaceId,
        ...(forClient
          ? { status: 'pending_approval', approval_status: 'pending', metadata: withClientReview(metadata) }
          : { status: 'scheduled', metadata }),
      })
      .eq('id', slot.id)
      .eq('user_id', user.id)
      .eq('status', 'draft')
      .select('id')
    if (error) {
      console.error('[smart-queue] could not schedule a draft:', error.message)
      return 'not saved, try again'
    }
    if (!rows?.length) return 'changed while this ran'
    saved.push({ id: slot.id, scheduled_at: slot.at.toISOString() })
    return null
  }

  const isYouTube = (slot: { id: string }) => (byId.get(slot.id)?.platforms ?? []).includes('youtube')
  const rest = slots.filter(s => !isYouTube(s))
  for (let i = 0; i < rest.length; i += 10) {
    for (const why of await Promise.all(rest.slice(i, i + 10).map(save))) if (why) reasons.push(why)
  }
  for (const slot of slots.filter(isYouTube)) {
    const why = await save(slot)
    if (why) reasons.push(why)
  }

  if (saved.length > 0 && !forClient) {
    // Without this event a scheduled post waits for the backstop sweep, which
    // runs every few hours. Awaited: a promise left behind can be dropped once
    // the answer is sent.
    try {
      await inngest.send(saved.map(p => ({ name: 'post/scheduled', data: { postId: p.id, scheduledAt: p.scheduled_at } })))
    } catch (err) {
      console.error('[smart-queue] posts saved, but their wake-ups were not queued:', err instanceof Error ? err.message : err)
    }
    recordFunnel(admin, user.id, 'post_scheduled', { via: 'smart_queue', posts: saved.length })
  }

  saved.sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
  const dayCount = new Set(saved.map(p => new Date(p.scheduled_at).toLocaleDateString('en-CA', { timeZone }))).size
  return NextResponse.json({ scheduled: saved.length, days: dayCount, posts: saved, left: groupReasons(reasons), ...(forClient && { sentToClient: true }) })
}
