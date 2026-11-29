import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * The YouTube channel details SocialMate keeps, and YouTube's 30-day rule
 * (Nov 28, 2026).
 *
 * At connect, SocialMate stores the channel's ID, title and thumbnail
 * (youtube.readonly) to show which channel is connected. YouTube's Developer
 * Policies (III.E.4) let an app keep that kind of data for no longer than 30
 * calendar days: after that it must refresh or delete it, and every 30 days it
 * must check that the person hasn't revoked access. Nothing refreshed it, so
 * a channel's details stayed as they were on the day it connected.
 *
 * A daily job (lib/inngest-youtube.ts) refreshes each channel once its details
 * are CHANNEL_REFRESH_DAYS old, which leaves days of retries before the limit.
 * It deletes the connection when Google says access is gone, when the channel
 * no longer exists, or when it still can't refresh at CHANNEL_DELETE_DAYS.
 */

export const CHANNEL_REFRESH_DAYS = 20
/** Past this, details that still can't be refreshed are deleted instead of kept. */
export const CHANNEL_DELETE_DAYS = 28
const DAY_MS = 86_400_000
const TIMEOUT_MS = 15_000

const TOKEN_URL    = 'https://oauth2.googleapis.com/token'
const REVOKE_URL   = 'https://oauth2.googleapis.com/revoke'
const CHANNELS_URL = 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true'

export type YouTubeChannelRow = {
  id: string
  user_id: string
  account_name: string | null
  platform_user_id: string | null
  refresh_token: string | null
  created_at: string
  metadata: Record<string, unknown> | null
}

/** When the channel details were last read from YouTube: the refresh stamp, else when the row was made. */
export function channelRefreshedAt(row: { created_at: string; metadata?: unknown }): number {
  const meta = row.metadata && typeof row.metadata === 'object' ? (row.metadata as Record<string, unknown>) : null
  const stamp = typeof meta?.channel_refreshed_at === 'string' ? Date.parse(meta.channel_refreshed_at) : NaN
  if (Number.isFinite(stamp)) return stamp
  const created = Date.parse(row.created_at)
  return Number.isFinite(created) ? created : 0
}

export function channelRefreshDue(row: { created_at: string; metadata?: unknown }, now: number = Date.now()): boolean {
  return now - channelRefreshedAt(row) >= CHANNEL_REFRESH_DAYS * DAY_MS
}

export type ChannelRefreshOutcome =
  | { result: 'refreshed' }
  | { result: 'removed'; reason: 'revoked' | 'no_channel' | 'no_refresh_token' | 'stale' }
  | { result: 'failed'; reason: string }

/**
 * Reads the channel again and saves what YouTube says now, or deletes the
 * connection when it can't be kept. The fetch is passed in so tests run it
 * without the network.
 */
export async function refreshYouTubeChannel(
  db: SupabaseClient,
  row: YouTubeChannelRow,
  opts: { fetchImpl?: typeof fetch; now?: number } = {},
): Promise<ChannelRefreshOutcome> {
  const fetchImpl = opts.fetchImpl ?? fetch
  const now = opts.now ?? Date.now()

  const remove = async (reason: 'revoked' | 'no_channel' | 'no_refresh_token' | 'stale'): Promise<ChannelRefreshOutcome> => {
    const { error } = await db.from('connected_accounts').delete().eq('id', row.id)
    if (error) return { result: 'failed', reason: `delete failed: ${error.message}` }
    return { result: 'removed', reason }
  }
  // A failure is retried the next day, until the details would be too old to keep.
  const failOrRemove = (reason: string): Promise<ChannelRefreshOutcome> | ChannelRefreshOutcome =>
    now - channelRefreshedAt(row) >= CHANNEL_DELETE_DAYS * DAY_MS
      ? remove('stale')
      : { result: 'failed', reason }

  // Without a refresh token nothing can be read or uploaded again.
  if (!row.refresh_token) return remove('no_refresh_token')

  let tokenRes: Response
  try {
    tokenRes = await fetchImpl(TOKEN_URL, {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id:     process.env.YOUTUBE_CLIENT_ID ?? '',
        client_secret: process.env.YOUTUBE_CLIENT_SECRET ?? '',
        refresh_token: row.refresh_token,
        grant_type:    'refresh_token',
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (e) {
    return failOrRemove(`token request failed: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (!tokenRes.ok) {
    const body = await tokenRes.json().catch(() => ({}))
    // Google's answer when the person removed access, or the grant expired.
    if (body?.error === 'invalid_grant') return remove('revoked')
    return failOrRemove(`token refresh answered ${tokenRes.status} ${body?.error ?? ''}`.trim())
  }
  const token = await tokenRes.json().catch(() => ({}))
  const accessToken: string | undefined = token?.access_token
  if (!accessToken) return failOrRemove('token refresh returned no access token')

  let channelRes: Response
  try {
    channelRes = await fetchImpl(CHANNELS_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal:  AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (e) {
    return failOrRemove(`channel request failed: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (!channelRes.ok) return failOrRemove(`channel lookup answered ${channelRes.status}`)
  const channels = await channelRes.json().catch(() => ({}))
  const channel = channels?.items?.[0]
  if (!channel) return remove('no_channel')

  const update: Record<string, unknown> = {
    account_name:      channel.snippet?.title || 'YouTube Channel',
    profile_image_url: channel.snippet?.thumbnails?.default?.url || null,
    platform_user_id:  channel.id || row.platform_user_id,
    access_token:      accessToken,
    expires_at:        new Date(now + Number(token.expires_in || 3600) * 1000).toISOString(),
    metadata:          { ...(row.metadata ?? {}), channel_refreshed_at: new Date(now).toISOString() },
  }
  if (token.refresh_token) update.refresh_token = token.refresh_token

  const { error } = await db.from('connected_accounts').update(update).eq('id', row.id)
  if (error) return failOrRemove(`saving the refreshed details failed: ${error.message}`)
  return { result: 'refreshed' }
}

/**
 * Ends SocialMate's access in the person's Google Account. Google treats a
 * token that is already invalid (400) as nothing left to revoke, which is the
 * outcome wanted, so only other failures return false.
 */
export async function revokeGoogleToken(
  token: string | null | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!token) return false
  try {
    const res = await fetchImpl(REVOKE_URL, {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:    new URLSearchParams({ token }),
      signal:  AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.ok || res.status === 400) return true
    console.warn('[YouTube] revoke answered', res.status)
    return false
  } catch (e) {
    console.warn('[YouTube] revoke failed:', e instanceof Error ? e.message : String(e))
    return false
  }
}
