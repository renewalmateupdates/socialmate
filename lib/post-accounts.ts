import type { SupabaseClient } from '@supabase/supabase-js'
import { platformDisplayName } from '@/lib/connected-platforms'
import { REMINDER } from '@/lib/reminder-platform'

/**
 * Which connected account a post goes out from.
 *
 * Pro and Agency include several accounts per platform and Compose asks which
 * one to use. Post now honored the answer. A scheduled post dropped it and went
 * out from the newest account whatever had been picked, and connecting a second
 * account moved every post already scheduled onto it (found Dec 24, 2026,
 * before anyone had two).
 *
 * So the account is settled when the post is saved and kept with it, in
 * posts.metadata.accounts. Every path that sends a saved post reads it back
 * through publishOptionsFor (lib/publish/post-inputs.ts).
 *
 * A post saved without one (campaigns, SOMA, anything from before this) goes
 * out from the first account connected, which is also the one Compose lists
 * first. Adding an account never moves those.
 *
 * Discord is not here: its channel (posts.destinations) says where it goes.
 * scripts/test-post-accounts.mjs covers the pure functions and every caller.
 */
export type AccountPick = {
  /** connected_accounts.id when the post was saved. */
  id: string
  /** The platform's own id for the account. Reconnecting makes a new row; this still finds it. */
  who: string | null
  /** There was no other account to choose, so replacing it means the post follows. */
  only?: true
}
export type AccountPicks = Record<string, AccountPick>

export type AccountRow = { id: string; platform: string; platform_user_id: string | null }
export type AccountsOf = { ownerId: string; accountWorkspaceId: string | null }

const NOT_AN_ACCOUNT = ['discord', REMINDER]

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** The picks saved with a post, without anything malformed. */
export function accountPicksOf(metadata: unknown): AccountPicks {
  const saved = isRecord(metadata) ? metadata.accounts : null
  const out: AccountPicks = {}
  if (!isRecord(saved)) return out
  for (const [platform, pick] of Object.entries(saved)) {
    if (!isRecord(pick) || typeof pick.id !== 'string' || !pick.id) continue
    out[platform] = {
      id: pick.id,
      who: typeof pick.who === 'string' && pick.who ? pick.who : null,
      ...(pick.only === true && { only: true as const }),
    }
  }
  return out
}

/** Post metadata with these picks in it, everything else kept. null when there is nothing to save. */
export function withAccountPicks(metadata: unknown, picks: AccountPicks): Record<string, unknown> | null {
  const base = isRecord(metadata) ? { ...metadata } : {}
  if (Object.keys(picks).length > 0) base.accounts = picks
  else delete base.accounts
  return Object.keys(base).length > 0 ? base : null
}

/**
 * The account for each platform: the one picked, or the first connected when
 * none was. `rows` are the workspace's accounts, first connected first.
 * `stale` lists platforms whose picked account isn't among them. Those are
 * never filled in with another account: that would post to the wrong one.
 */
export function chooseAccounts(platforms: string[], selected: unknown, rows: AccountRow[]): { picks: AccountPicks; stale: string[] } {
  const wanted = isRecord(selected) ? selected : {}
  const picks: AccountPicks = {}
  const stale: string[] = []
  for (const platform of Array.from(new Set(platforms ?? []))) {
    if (NOT_AN_ACCOUNT.includes(platform)) continue
    const mine = rows.filter(r => r.platform === platform)
    const id = wanted[platform]
    const row = typeof id === 'string' && id ? mine.find(r => r.id === id) : mine[0]
    if (row) picks[platform] = { id: row.id, who: row.platform_user_id, ...(mine.length === 1 && { only: true as const }) }
    else if (id && mine.length > 0) stale.push(platform)
  }
  return { picks, stale }
}

/**
 * Saved picks against the accounts connected now. `gone` lists platforms whose
 * picked account was disconnected while others remain: those fail with a
 * reason. A platform with no account left is in neither, and the publisher says
 * nothing is connected.
 */
export function matchPicks(picks: AccountPicks, rows: AccountRow[]): { ids: Record<string, string>; gone: string[] } {
  const ids: Record<string, string> = {}
  const gone: string[] = []
  for (const [platform, pick] of Object.entries(picks)) {
    const mine = rows.filter(r => r.platform === platform)
    if (mine.length === 0) continue
    const row = mine.find(r => r.id === pick.id)
      ?? (pick.who ? mine.find(r => r.platform_user_id === pick.who) : undefined)
      ?? (pick.only && mine.length === 1 ? mine[0] : undefined)
    if (row) ids[platform] = row.id
    else gone.push(platform)
  }
  return { ids, gone }
}

/** What a post says when the account it was for isn't connected any more. */
export function accountGoneMessage(platform: string): string {
  const name = platformDisplayName(platform)
  return `The ${name} account this post was for isn't connected any more. Reconnect it in Accounts, or open the post and pick another ${name} account.`
}

/** What Compose hears when it names an account that isn't in this workspace. */
export function staleAccountMessage(platforms: string[]): string {
  const names = platforms.map(platformDisplayName).join(' and ')
  return `The ${names} account you picked isn't connected any more. Reload the page and pick again.`
}

/** The workspace's accounts, first connected first. null when the read failed. */
export async function accountRowsFor(db: SupabaseClient, scope: AccountsOf, platforms: string[]): Promise<AccountRow[] | null> {
  if (platforms.length === 0) return []
  let query = db
    .from('connected_accounts')
    .select('id, platform, platform_user_id')
    .eq('user_id', scope.ownerId)
    .in('platform', platforms)
  query = scope.accountWorkspaceId ? query.eq('workspace_id', scope.accountWorkspaceId) : query.is('workspace_id', null)
  const { data, error } = await query.order('created_at', { ascending: true })
  if (error) {
    console.warn('[post-accounts] account lookup failed:', error.message)
    return null
  }
  return (data ?? []) as AccountRow[]
}

/** chooseAccounts for a post being saved. null when the accounts couldn't be read. */
export async function pickAccounts(
  db: SupabaseClient, scope: AccountsOf, platforms: string[], selected: unknown,
): Promise<{ picks: AccountPicks; stale: string[] } | null> {
  const rows = await accountRowsFor(db, scope, platforms ?? [])
  return rows ? chooseAccounts(platforms, selected, rows) : null
}

/**
 * matchPicks for a post being sent. When the accounts can't be read the saved
 * ids go through as they are: the publisher looks each one up itself, and
 * refusing is better than falling back to another account.
 */
export async function accountIdsFor(
  db: SupabaseClient, scope: AccountsOf, picks: AccountPicks,
): Promise<{ ids: Record<string, string>; gone: string[] }> {
  const platforms = Object.keys(picks)
  if (platforms.length === 0) return { ids: {}, gone: [] }
  const rows = await accountRowsFor(db, scope, platforms)
  if (!rows) return { ids: Object.fromEntries(platforms.map(p => [p, picks[p].id])), gone: [] }
  return matchPicks(picks, rows)
}
