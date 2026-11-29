import { inngest } from '@/lib/inngest'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { createNotification } from '@/lib/notify'
import { channelRefreshDue, channelRefreshedAt, refreshYouTubeChannel, type YouTubeChannelRow } from '@/lib/youtube-channel'

/**
 * Keeps each connected YouTube channel's stored details inside YouTube's
 * 30-day limit (lib/youtube-channel.ts says why). Daily; each run refreshes at
 * most BATCH channels, oldest first, and only those CHANNEL_REFRESH_DAYS old,
 * so a channel costs one token refresh and one channels.list (1 quota unit)
 * about every three weeks.
 *
 * Step outputs are stored by Inngest, so the lookup returns ids only and each
 * step reads its own row: no token ever lands in a step's output.
 */

const BATCH = 50
const COLUMNS = 'id, user_id, account_name, platform_user_id, refresh_token, created_at, metadata'

const REMOVED: Record<string, string> = {
  revoked:          "SocialMate's access to your YouTube channel was removed in your Google Account, so SocialMate deleted its copy of your channel details. Reconnect YouTube on Accounts to post there again.",
  no_channel:       "SocialMate couldn't find your YouTube channel any more, so it deleted its copy of your channel details. Reconnect YouTube on Accounts to post there again.",
  no_refresh_token: "Your YouTube connection can't be renewed, so SocialMate deleted its copy of your channel details. Reconnect YouTube on Accounts to post there again.",
  stale:            "SocialMate couldn't check your YouTube connection for several weeks, so it deleted its copy of your channel details. Reconnect YouTube on Accounts to post there again.",
}

export const refreshYouTubeChannels = inngest.createFunction(
  { id: 'refresh-youtube-channels', name: 'Refresh YouTube Channel Details', retries: 1 },
  { cron: '45 7 * * *' },
  async ({ step }) => {
    const due = await step.run('find-due', async () => {
      const { data, error } = await getSupabaseAdmin()
        .from('connected_accounts')
        .select('id, created_at, metadata')
        .eq('platform', 'youtube')
        .limit(5000)
      if (error) throw new Error(`YouTube accounts lookup failed: ${error.message}`)
      const now = Date.now()
      return (data ?? [])
        .filter(row => channelRefreshDue(row, now))
        .sort((a, b) => channelRefreshedAt(a) - channelRefreshedAt(b))
        .slice(0, BATCH)
        .map(row => row.id as string)
    })

    let failed = 0
    for (const id of due) {
      const outcome = await step.run(`refresh-${id}`, async () => {
        const db = getSupabaseAdmin()
        const { data: row, error } = await db.from('connected_accounts').select(COLUMNS).eq('id', id).maybeSingle()
        if (error) throw new Error(`YouTube account read failed: ${error.message}`)
        // Disconnected since the lookup: nothing left to keep fresh.
        if (!row) return { result: 'gone' as const }

        const result = await refreshYouTubeChannel(db, row as YouTubeChannelRow)
        if (result.result === 'removed') {
          await createNotification(db, {
            userId:  (row as YouTubeChannelRow).user_id,
            // The type the bell already knows for a connection that stopped working.
            type:    'connection_expiring',
            title:   'YouTube was disconnected',
            message: REMOVED[result.reason],
            href:    '/accounts',
            data:    { platform: 'youtube', account_id: id, reason: result.reason },
          })
        }
        if (result.result === 'failed') console.warn(`[YouTube refresh] ${id}: ${result.reason}`)
        return result
      })
      if (outcome.result === 'failed') failed++
    }

    // A run that swallowed its failures would look like one with nothing to do.
    // Each failed channel is retried tomorrow; this only makes the run show red.
    if (failed > 0) throw new Error(`${failed} of ${due.length} YouTube channels could not be refreshed`)
    return { refreshed: due.length }
  },
)
