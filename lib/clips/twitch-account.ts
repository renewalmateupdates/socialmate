// Calls Twitch as the person who connected it on /clips. One place for the
// token, its refresh, and what to say when it no longer works.
import type { SupabaseClient } from '@supabase/supabase-js'

const LIMIT_MS = 10_000

async function refresh(refreshToken: string): Promise<{ access_token: string; refresh_token: string } | null> {
  try {
    const res = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id:     process.env.TWITCH_CLIENT_ID!,
        client_secret: process.env.TWITCH_CLIENT_SECRET!,
        grant_type:    'refresh_token',
        refresh_token: refreshToken,
      }),
      signal: AbortSignal.timeout(LIMIT_MS),
    })
    if (!res.ok) return null
    const data = await res.json()
    return data.access_token ? { access_token: data.access_token, refresh_token: data.refresh_token || refreshToken } : null
  } catch (err) {
    console.warn('[twitch] token refresh failed:', err instanceof Error ? err.message : err)
    return null
  }
}

export type TwitchAccount = { channelId: string; call: (path: string, init?: RequestInit) => Promise<Response> }

/** Null when Twitch isn't connected. `call` answers 401 when the person has to connect again. */
export async function twitchAccount(supabase: SupabaseClient, userId: string): Promise<TwitchAccount | null> {
  // The newest one: the table allows a row per channel, so someone who connected
  // two Twitch accounts has two.
  const { data, error } = await supabase
    .from('clip_connections')
    .select('channel_id, access_token, refresh_token')
    .eq('user_id', userId).eq('platform', 'twitch')
    .order('created_at', { ascending: false }).limit(1)
  if (error) throw new Error(`Could not read the Twitch connection: ${error.message}`)
  const conn = data?.[0]
  if (!conn) return null

  let token = conn.access_token as string
  const send = (path: string, init: RequestInit = {}) => fetch(`https://api.twitch.tv/helix${path}`, {
    ...init,
    headers: { 'Client-Id': process.env.TWITCH_CLIENT_ID!, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(LIMIT_MS),
  })
  return {
    channelId: conn.channel_id as string,
    call: async (path, init) => {
      const res = await send(path, init)
      if (res.status !== 401 || !conn.refresh_token) return res
      const fresh = await refresh(conn.refresh_token as string)
      if (!fresh) return res
      token = fresh.access_token
      const { error: saveError } = await supabase
        .from('clip_connections')
        .update({ access_token: fresh.access_token, refresh_token: fresh.refresh_token })
        .eq('user_id', userId).eq('platform', 'twitch').eq('channel_id', conn.channel_id)
      if (saveError) console.warn('[twitch] refreshed token not saved:', saveError.message)
      return send(path, init)
    },
  }
}
