import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { isJailPlatform, startCooling } from '@/lib/platform-jail'
import { ACCESS_COLUMNS, endPlatformAccess, type LeavingAccount } from '@/lib/platform-access'

export type DisconnectResult = { ok: true } | { ok: false; status: 403 | 500; error: string }

/**
 * The one way a social account is disconnected (Dec 23, 2026). Nine routes and
 * the Accounts page each did it their own way. The page deleted the row itself
 * for every platform but X and YouTube, so the wait in lib/platform-jail.ts
 * never started, the registry went on saying "connected", and the account could
 * not be connected to any other SocialMate account again.
 *
 * `supabase` is the person's own session, so row security decides what they can see.
 */
export async function disconnectAccount(supabase: SupabaseClient, userId: string, accountId: string): Promise<DisconnectResult> {
  const { data: account, error: lookupError } = await supabase
    .from('connected_accounts')
    .select(`user_id, ${ACCESS_COLUMNS}`)
    .eq('id', accountId)
    .maybeSingle<LeavingAccount & { user_id: string }>()
  if (lookupError) {
    console.error('[disconnect] lookup failed:', lookupError.message)
    return { ok: false, status: 500, error: 'Could not disconnect this account. Please try again.' }
  }
  // Already gone: the outcome the person asked for.
  if (!account) return { ok: true }
  // A teammate can see it. A delete under their session matched no rows, and the page said "disconnected".
  if (account.user_id !== userId) return { ok: false, status: 403, error: 'Only the person who connected this account can disconnect it.' }

  const { error } = await supabase.from('connected_accounts').delete().eq('id', account.id).eq('user_id', userId)
  if (error) {
    console.error(`[disconnect] ${account.platform} delete failed:`, error.message)
    return { ok: false, status: 500, error: 'Could not disconnect this account. Please try again.' }
  }

  // After the delete, so a delete that fails leaves a connection that still works.
  await endPlatformAccess(getSupabaseAdmin(), account)
  if (account.platform_user_id && isJailPlatform(account.platform)) await startCooling(account.platform, account.platform_user_id, userId)
  return { ok: true }
}
