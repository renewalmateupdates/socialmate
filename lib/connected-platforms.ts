import type { SupabaseClient } from '@supabase/supabase-js'
import type { AccountScope } from '@/lib/team-workspaces'
import { REMINDER, REMINDER_NAME } from '@/lib/reminder-platform'

/**
 * Can this post actually go out? One answer for every place that asks.
 *
 * Compose let people pick a platform they had never connected and press
 * Schedule. The post saved, the Queue and the Dashboard called it Scheduled,
 * the streak counted it, and it failed at its time with "No Bluesky account
 * connected". An outside tester walked into exactly that on Nov 21, 2026, and
 * /admin/failure-log showed both of his posts failing that way.
 *
 * A platform counts as connected when the account owner has a
 * connected_accounts row for it in the post's account scope. Discord and
 * Telegram post into a channel saved in post_destinations, so they need one in
 * that scope; Telegram also needs its bot. A bot alone, or a Discord sign-in
 * with no channel picked, used to count and the post failed at its time
 * (Dec 3, 2026). The scope is lib/team-workspaces.ts's: the owner's rows,
 * workspace_id null for a personal workspace and the workspace id otherwise.
 *
 * The pure functions below are shared by /api/posts/create, the thread route,
 * Compose, the Dashboard, the Queue and /api/streak.
 * scripts/test-connected-platforms.mjs covers them.
 */

// Platform ids as posts store them, and the name people know.
const NAMES: Record<string, string> = {
  twitter:   'X',
  bluesky:   'Bluesky',
  mastodon:  'Mastodon',
  discord:   'Discord',
  telegram:  'Telegram',
  linkedin:  'LinkedIn',
  tiktok:    'TikTok',
  instagram: 'Instagram',
  facebook:  'Facebook',
  threads:   'Threads',
  youtube:   'YouTube',
  pinterest: 'Pinterest',
  [REMINDER]: REMINDER_NAME,
}

export function platformDisplayName(id: string): string {
  return NAMES[id] ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : id)
}

/** "Bluesky", "Bluesky and X", "Bluesky, Mastodon and X". */
export function listPlatformNames(ids: string[]): string {
  const names = ids.map(platformDisplayName)
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** The selected platforms that have no connection, in the order they were picked. A reminder needs none. */
export function missingConnections(selected: string[], connected: Set<string> | string[]): string[] {
  const has = connected instanceof Set ? connected : new Set(connected)
  return (selected ?? []).filter(p => p !== REMINDER && !has.has(p))
}

// What to do about a platform that is set up but has no channel to post into.
const PICK_A_CHANNEL: Record<string, string> = {
  discord:  "Discord has no channel picked yet, so this can't go out. Pick one on the Accounts page, or untick Discord.",
  telegram: "Telegram has no channel to post into yet, so this can't go out. Add one under Accounts, Destinations, or untick Telegram.",
}

/** Discord and Telegram post into a saved channel (lib/publish/discord.ts, telegram.ts). */
export const CHANNEL_PLATFORMS = Object.keys(PICK_A_CHANNEL)

/** What the API says when a post names a platform it can't go out to. */
export function notConnectedMessage(missing: string[], noChannel: string[] = []): string {
  const unconnected = missing.filter(p => !noChannel.includes(p))
  const one = unconnected.length === 1
  const lines = unconnected.length === 0 ? [] : [
    `No ${listPlatformNames(unconnected)} account connected, so this can't go out. ` +
    `Connect ${one ? 'it' : 'them'} in Accounts, or untick ${one ? 'it' : 'them'}.`,
  ]
  return lines.concat(noChannel.map(p => PICK_A_CHANNEL[p]).filter(Boolean)).join(' ')
}

/** `destination` marks a post_destinations row: a channel to post into. */
export type ConnectionRow = { platform: string; workspace_id: string | null; destination?: boolean }

/** connected_accounts rows and post_destinations rows as one list, told apart. */
export function toConnectionRows(accounts: ConnectionRow[], destinations: ConnectionRow[]): ConnectionRow[] {
  return (accounts ?? []).concat((destinations ?? []).map(d => ({ ...d, destination: true })))
}

/** Platforms a post can go out to in one account scope (null = a personal workspace). */
export function connectedInScope(rows: ConnectionRow[], accountWorkspaceId: string | null): Set<string> {
  const out = new Set<string>()
  const channels = new Set<string>()
  for (const r of rows ?? []) {
    if ((r.workspace_id ?? null) !== (accountWorkspaceId ?? null)) continue
    out.add(r.platform)
    if (r.destination) channels.add(r.platform)
  }
  for (const p of CHANNEL_PLATFORMS) {
    // The Telegram publisher takes the owner's bot from any workspace.
    const bot = p !== 'telegram' || (rows ?? []).some(r => r.platform === p && !r.destination)
    if (!channels.has(p) || !bot) out.delete(p)
  }
  return out
}

/** Of the missing platforms, those set up in this scope with no channel to post into. */
export function awaitingChannel(rows: ConnectionRow[], accountWorkspaceId: string | null, missing: string[]): string[] {
  return missing.filter(p => CHANNEL_PLATFORMS.includes(p) && (rows ?? []).some(
    r => r.platform === p && !r.destination && (r.workspace_id ?? null) === (accountWorkspaceId ?? null)))
}

/** Why setup's first post can only be saved as a draft: X needs Pro, or no channel yet. */
export type DraftOnlyReason = 'x' | 'channel'

/**
 * The reason a text post to this platform could not go out yet, or null. X is
 * 0 posts on Free (lib/publish/twitter.ts); Discord and Telegram need a
 * channel. rows null means the lookup failed: don't hold a post back on a guess.
 */
export function draftOnlyReason(platform: string, plan: string, rows: ConnectionRow[] | null): DraftOnlyReason | null {
  if (platform === 'twitter') return plan === 'free' ? 'x' : null
  if (!CHANNEL_PLATFORMS.includes(platform) || !rows) return null
  return connectedInScope(rows, null).has(platform) ? null : 'channel'
}

export type ScopeWorkspace = { id: string; is_personal: boolean }

/**
 * The platforms a saved post names that nothing is connected to, in the scope
 * it will post from. [] when it can go out, and also when we can't tell: a
 * post in a workspace this person doesn't own posts from the owner's accounts,
 * which they can't read, so it is never flagged from here.
 */
export function unconnectedForPost(
  post: { platforms?: string[] | null; workspace_id?: string | null },
  rows: ConnectionRow[],
  ownedWorkspaces: ScopeWorkspace[],
): string[] {
  const ws = post.workspace_id ? ownedWorkspaces.find(w => w.id === post.workspace_id) : undefined
  if (post.workspace_id && !ws) return []
  const scope = !ws || ws.is_personal ? null : ws.id
  return missingConnections(post.platforms ?? [], connectedInScope(rows, scope))
}

/**
 * When a post counts toward the posting streak, or null when it doesn't: the
 * time it was due, for a scheduled post as long as it can go out, or the time
 * a Post Now post went out. Drafts, failed posts and posts waiting on approval
 * never count. Scheduled posts count on the day they are due so scheduling a
 * week ahead keeps the streak (June 2026), and a post keeps that day once it
 * goes out: 274 of 1,712 published posts went out on a later UTC day than
 * planned, held up by outages and flushed together (posts due Mar 30 went out
 * Sep 26), and anchoring on published_at moved all of them onto the flush day
 * and broke streaks over our own delays (Nov 26, 2026).
 */
export function streakTimeOf(
  post: { status: string; published_at?: string | null; scheduled_at?: string | null; created_at?: string | null },
  canGoOut: boolean,
): string | null {
  if (post.status === 'published' || post.status === 'partial') {
    return post.scheduled_at || post.published_at || post.created_at || null
  }
  if (post.status === 'scheduled' && canGoOut) return post.scheduled_at || null
  return null
}

export type StreakPost = {
  status: string
  platforms?: string[] | null
  workspace_id?: string | null
  published_at?: string | null
  scheduled_at?: string | null
  created_at?: string | null
}

/**
 * /api/streak's days: how many of a person's own posts count toward the
 * streak on each UTC day (YYYY-MM-DD), from `since` on, by streakTimeOf. A
 * scheduled post that names a platform with nothing connected doesn't count.
 * rows or owned null means the connection check couldn't run, and scheduled
 * posts then count, as they did before the check existed.
 */
export function streakDayMap(
  posts: StreakPost[],
  rows: ConnectionRow[] | null,
  owned: ScopeWorkspace[] | null,
  since: Date,
): Record<string, number> {
  const days: Record<string, number> = {}
  for (const p of posts ?? []) {
    const canGoOut = p.status !== 'scheduled' || !rows || !owned || unconnectedForPost(p, rows, owned).length === 0
    const at = streakTimeOf(p, canGoOut)
    if (!at) continue
    const when = new Date(at)
    if (isNaN(when.getTime()) || when < since) continue
    const day = when.toISOString().slice(0, 10)
    days[day] = (days[day] ?? 0) + 1
  }
  return days
}

/**
 * Can a Video Studio video go out? Studio's scheduled publisher posts from
 * its author's TikTok account whatever the workspace (getValidAccessToken in
 * lib/tiktok-auth.ts reads by user and platform only), so any TikTok row of
 * the author's counts. `rows` must be the author's own.
 */
export function tiktokStudioConnected(rows: ConnectionRow[]): boolean {
  return (rows ?? []).some(r => r.platform === 'tiktok')
}

/**
 * Everything a person has connected, with its workspace: their
 * connected_accounts rows and their Discord and Telegram destinations. Two
 * reads, whatever the number of posts being checked. null when either failed:
 * callers then flag nothing rather than mark every post as unable to go out.
 * Works with the browser client (RLS: the person's own rows) and the admin one.
 */
export async function connectionRowsFor(client: SupabaseClient, userId: string): Promise<ConnectionRow[] | null> {
  const [a, d] = await Promise.all([
    client.from('connected_accounts').select('platform, workspace_id').eq('user_id', userId),
    client.from('post_destinations').select('platform, workspace_id').eq('user_id', userId),
  ])
  if (a.error || d.error) {
    console.warn('[connected-platforms] connection lookup failed:', a.error?.message ?? d.error?.message)
    return null
  }
  return toConnectionRows((a.data ?? []) as ConnectionRow[], (d.data ?? []) as ConnectionRow[])
}

/**
 * The platforms a workspace can post to, read server-side for its account
 * owner, with the rows behind the answer. null when a lookup failed: callers
 * then skip the check rather than refuse every post because the database
 * hiccuped. The publisher still refuses a platform with no account, as it
 * always has.
 */
export async function connectedPlatformsFor(
  admin: SupabaseClient,
  scope: AccountScope,
): Promise<{ connected: Set<string>; rows: ConnectionRow[] } | null> {
  const rows = await connectionRowsFor(admin, scope.ownerId)
  if (!rows) return null
  return { connected: connectedInScope(rows, scope.accountWorkspaceId), rows }
}
