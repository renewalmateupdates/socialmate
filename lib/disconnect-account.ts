import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { isJailPlatform, startCooling } from '@/lib/platform-jail'
import { revokeGoogleToken } from '@/lib/youtube-channel'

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
    .select('id, user_id, platform, platform_user_id, access_token, refresh_token')
    .eq('id', accountId)
    .maybeSingle()
  if (lookupError) {
    console.error('[disconnect] lookup failed:', lookupError.message)
    return { ok: false, status: 500, error: 'Could not disconnect this account. Please try again.' }
  }
  // Already gone: the outcome the person asked for.
  if (!account) return { ok: true }
  // A teammate can see it. A delete under their session matched no rows, and the page said "disconnected".
  if (account.user_id !== userId) return { ok: false, status: 403, error: 'Only the person who connected this account can disconnect it.' }

  if (account.platform === 'youtube') await endGoogleAccess(account)

  const { error } = await supabase.from('connected_accounts').delete().eq('id', account.id).eq('user_id', userId)
  if (error) {
    console.error(`[disconnect] ${account.platform} delete failed:`, error.message)
    return { ok: false, status: 500, error: 'Could not disconnect this account. Please try again.' }
  }

  if (account.platform_user_id && isJailPlatform(account.platform)) await startCooling(account.platform, account.platform_user_id, userId)
  return { ok: true }
}

/**
 * YouTube's policies expect a disconnect to end SocialMate's access in the
 * person's Google Account too. Revoking ends the grant every connection of the
 * same channel shares, so while another one holds this channel, only this copy
 * is deleted. When unsure, don't revoke: a lost revoke leaves access the person
 * can remove in their Google Account; a wrong one breaks someone else's posts.
 */
async function endGoogleAccess(account: { id: string; platform_user_id: string | null; access_token: string | null; refresh_token: string | null }) {
  if (account.platform_user_id) {
    const { count, error } = await getSupabaseAdmin()
      .from('connected_accounts')
      .select('id', { count: 'exact', head: true })
      .eq('platform', 'youtube')
      .eq('platform_user_id', account.platform_user_id)
      .neq('id', account.id)
    if (error) console.warn('[disconnect] shared YouTube channel check failed:', error.message)
    if (error || (count ?? 0) > 0) return
  }
  await revokeGoogleToken(account.refresh_token || account.access_token)
}
