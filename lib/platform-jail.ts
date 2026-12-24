import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { COOLING_DAYS } from '@/lib/cooling-days'

/**
 * A social account belongs to one SocialMate account at a time, and waits
 * COOLING_DAYS after a disconnect before a different one can connect it.
 *
 * It exists for one abuse case: a single account being handed from one
 * SocialMate user to another, each picking up a fresh quota with it. It was never meant to stop
 * anyone reconnecting their own account, and our own messages tell people to
 * do exactly that when a token expires or a connection breaks.
 *
 * X was fixed for that in b3baaa8b: its disconnect kept the owner and its
 * callback let the owner back in. The other five platforms each had their own
 * copy of the check, never got the fix, and nulled the owner on disconnect, so
 * anyone who disconnected and reconnected their own TikTok, Bluesky, Mastodon,
 * Telegram or Discord was refused for six weeks. Every registry read and write
 * goes through this file now, so the six copies cannot drift apart again.
 *
 * Since Dec 23, 2026 every platform is covered (LinkedIn, YouTube and Meta's
 * three never were), and connected_accounts decides who holds an account now.
 * The registry only knows about disconnects: rows stuck on "active" after one,
 * because the Accounts page deleted the connection itself, refused those
 * accounts for good.
 */

export { COOLING_DAYS }

const JAIL_PLATFORMS = ['twitter', 'tiktok', 'bluesky', 'mastodon', 'telegram', 'discord', 'linkedin', 'youtube', 'instagram', 'facebook', 'threads'] as const
export type JailPlatform = (typeof JAIL_PLATFORMS)[number]
export const isJailPlatform = (p: string): p is JailPlatform => (JAIL_PLATFORMS as readonly string[]).includes(p)

const DAY_MS = 24 * 60 * 60 * 1000
const coolingEnd = (from: Date) => new Date(from.getTime() + COOLING_DAYS * DAY_MS)

export interface RegistryRecord {
  status: string | null
  connected_to_user: string | null
  cooling_until: string | null
  updated_at?: string | null
}

export type ReconnectVerdict =
  | { allowed: true }
  | { allowed: false; reason: 'already_connected' }
  | { allowed: false; reason: 'in_cooldown'; until: string }

/**
 * Whether `userId` may connect the platform account this registry row is for.
 * `heldByAnother`: a different SocialMate account has it connected right now.
 * Pure, so the decision can be tested without a database.
 */
export function reconnectVerdict(
  record: RegistryRecord | null,
  userId: string,
  now: Date = new Date(),
  heldByAnother = false,
): ReconnectVerdict {
  if (heldByAnother) return { allowed: false, reason: 'already_connected' }
  if (!record) return { allowed: true }
  // The owner coming back is never the abuse case, whatever the status says.
  if (record.connected_to_user === userId) return { allowed: true }
  // "active" with nobody holding it: a disconnect that never reached the
  // registry. The wait runs from the last time the row changed.
  const until = record.status === 'active' && record.updated_at ? coolingEnd(new Date(record.updated_at))
    : record.status === 'cooling' && record.cooling_until ? new Date(record.cooling_until)
    : null
  return until && until > now ? { allowed: false, reason: 'in_cooldown', until: until.toISOString() } : { allowed: true }
}

/**
 * Reads who holds the account and its registry row, and decides. A failed read
 * lets the connect through, as it always has: refusing every connect because
 * neither could be read would lock everyone out at once, which is worse than
 * the abuse case.
 */
export async function checkReconnect(
  platform: JailPlatform,
  platformAccountId: string,
  userId: string,
): Promise<ReconnectVerdict> {
  const db = getSupabaseAdmin()
  const [registry, holders] = await Promise.all([
    db.from('platform_account_registry')
      .select('status, connected_to_user, cooling_until, updated_at')
      .eq('platform', platform)
      .eq('platform_account_id', platformAccountId)
      .maybeSingle(),
    db.from('connected_accounts')
      .select('id')
      .eq('platform', platform)
      .eq('platform_user_id', platformAccountId)
      .neq('user_id', userId)
      .limit(1),
  ])
  if (registry.error) console.warn(`[platform-jail] ${platform} registry read failed, allowing:`, registry.error.message)
  if (holders.error) console.warn(`[platform-jail] ${platform} holder read failed, allowing:`, holders.error.message)
  return reconnectVerdict((registry.data as RegistryRecord | null) ?? null, userId, new Date(), (holders.data?.length ?? 0) > 0)
}

/** The `?error=` a callback sends back for a refusal (lib/connect-errors.ts says it in words). */
export const refusalQuery = (platform: JailPlatform, verdict: Extract<ReconnectVerdict, { allowed: false }>) =>
  verdict.reason === 'already_connected' ? `error=${platform}_already_connected` : `error=${platform}_in_cooldown&until=${encodeURIComponent(verdict.until)}`

/** Records that `userId` now holds this platform account. */
export async function markConnected(
  platform: JailPlatform,
  platformAccountId: string,
  userId: string,
): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from('platform_account_registry')
    .upsert(
      {
        platform,
        platform_account_id: platformAccountId,
        connected_to_user: userId,
        status: 'active',
        disconnected_at: null,
        cooling_until: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'platform,platform_account_id' },
    )
  if (error) console.warn(`[platform-jail] ${platform} registry upsert failed:`, error.message)
}

/**
 * Starts the wait after a disconnect. The owner is deliberately kept: it is
 * what lets reconnectVerdict tell the owner coming back apart from someone
 * else picking the account up. An upsert, because an account connected before
 * its platform was covered has no row yet.
 */
export async function startCooling(
  platform: JailPlatform,
  platformAccountId: string,
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  const until = coolingEnd(now)
  const { error } = await getSupabaseAdmin()
    .from('platform_account_registry')
    .upsert(
      {
        platform,
        platform_account_id: platformAccountId,
        connected_to_user: userId,
        status: 'cooling',
        disconnected_at: now.toISOString(),
        cooling_until: until.toISOString(),
        updated_at: now.toISOString(),
      },
      { onConflict: 'platform,platform_account_id' },
    )
  if (error) console.warn(`[platform-jail] ${platform} cooling write failed:`, error.message)
}

/** A registry row as account deletion reads it, so it can be put back. */
export interface RegistryRow extends RegistryRecord {
  id: string
  disconnected_at: string | null
  updated_at: string | null
}

/**
 * What a registry row becomes when the account holding it is deleted.
 *
 * The owner has to go. connected_to_user references auth.users with no ON
 * DELETE rule, so while a row names the account, the account cannot be
 * deleted (lib/account-deletion.ts has the story). An active row then starts
 * the same wait a disconnect does: with the owner gone, nobody is
 * "the owner coming back", and deleting an account and signing up again is
 * the hand-over this pause exists to slow down. A row that is already cooling
 * or released keeps its status and dates. Pure, so it can be tested.
 */
export function releasedForDeletedOwner(
  record: Pick<RegistryRow, 'status' | 'disconnected_at' | 'cooling_until'>,
  now: Date = new Date(),
) {
  const stamp = now.toISOString()
  if (record.status === 'active') {
    return {
      connected_to_user: null,
      status: 'cooling',
      disconnected_at: stamp,
      cooling_until: coolingEnd(now).toISOString(),
      updated_at: stamp,
    }
  }
  return {
    connected_to_user: null,
    status: record.status,
    disconnected_at: record.disconnected_at,
    cooling_until: record.cooling_until,
    updated_at: stamp,
  }
}

/**
 * Frees every registry row that names `userId`, so the auth user can be
 * deleted, and returns the rows as they were for restoreRegistryRows().
 *
 * Throws if a read or write fails, after putting back whatever it had already
 * changed: an account with a row still pointing at it cannot be deleted, so
 * carrying on would only fail later with a worse message.
 */
export async function releaseRegistryForDeletion(
  db: SupabaseClient,
  userId: string,
  now: Date = new Date(),
): Promise<RegistryRow[]> {
  const { data, error } = await db
    .from('platform_account_registry')
    .select('id, status, connected_to_user, disconnected_at, cooling_until, updated_at')
    .eq('connected_to_user', userId)
  if (error) throw new Error(`registry read failed: ${error.message}`)

  const rows = (data ?? []) as RegistryRow[]
  const changed: RegistryRow[] = []
  for (const row of rows) {
    const { error: writeError } = await db
      .from('platform_account_registry')
      .update(releasedForDeletedOwner(row, now))
      .eq('id', row.id)
    if (writeError) {
      await restoreRegistryRows(db, changed)
      throw new Error(`registry release failed: ${writeError.message}`)
    }
    changed.push(row)
  }
  return rows
}

/** Puts rows back exactly as releaseRegistryForDeletion() found them. */
export async function restoreRegistryRows(db: SupabaseClient, rows: RegistryRow[]): Promise<void> {
  for (const row of rows) {
    const { error } = await db
      .from('platform_account_registry')
      .update({
        connected_to_user: row.connected_to_user,
        status: row.status,
        disconnected_at: row.disconnected_at,
        cooling_until: row.cooling_until,
        updated_at: row.updated_at,
      })
      .eq('id', row.id)
    if (error) console.error(`[platform-jail] could not restore registry row ${row.id}:`, error.message)
  }
}
