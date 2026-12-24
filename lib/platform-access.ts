import type { SupabaseClient } from '@supabase/supabase-js'
import { revokeTiktokAccess } from '@/lib/tiktok-auth'
import { revokeGoogleToken } from '@/lib/youtube-channel'

/** What endPlatformAccess needs. Read it before the row is deleted. */
export const ACCESS_COLUMNS = 'id, platform, platform_user_id, access_token, refresh_token, expires_at'

export type LeavingAccount = {
  id: string
  platform: string
  platform_user_id: string | null
  access_token: string | null
  refresh_token: string | null
  expires_at?: string | null
}

/**
 * Ends SocialMate's access at the platform itself, once the connection is gone
 * from our side: a disconnect, or a deleted SocialMate account. YouTube's
 * policies expect it, and our privacy policy promises it for TikTok, where only
 * our copy of the sign-in used to be deleted (Dec 24, 2026).
 *
 * Ending it ends every connection of the same account, so while another one is
 * using it only our copy goes. When unsure, don't: a lost request leaves access
 * the person can remove in that platform's own settings; a wrong one breaks
 * someone else's posts. Never throws.
 */
export async function endPlatformAccess(db: SupabaseClient, account: LeavingAccount): Promise<void> {
  if (account.platform !== 'youtube' && account.platform !== 'tiktok') return
  try {
    if (account.platform_user_id) {
      const { count, error } = await db
        .from('connected_accounts')
        .select('id', { count: 'exact', head: true })
        .eq('platform', account.platform)
        .eq('platform_user_id', account.platform_user_id)
        .neq('id', account.id)
      if (error) console.warn(`[platform-access] shared ${account.platform} check failed:`, error.message)
      if (error || (count ?? 0) > 0) return
    }
    if (account.platform === 'youtube') await revokeGoogleToken(account.refresh_token || account.access_token)
    else await revokeTiktokAccess(account)
  } catch (err) {
    console.warn(`[platform-access] could not end ${account.platform} access:`, err instanceof Error ? err.message : err)
  }
}
