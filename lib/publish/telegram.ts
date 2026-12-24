import { PLATFORM_TEXT_LIMITS } from '@/lib/post-length'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { fetchVideo, isVideoUrl } from './video'


const MAX_TELEGRAM_LENGTH      = PLATFORM_TEXT_LIMITS.telegram
const MAX_TELEGRAM_CAPTION_LEN = 1024

export async function publishToTelegram(
  userId:        string,
  content:       string,
  destinationId?: string,
  mediaUrls?:    string[],
  accountId?:    string,
  workspaceId?:  string | null
): Promise<string> {
  // Enforce 4096 character limit
  if (content.length > MAX_TELEGRAM_LENGTH) {
    throw new Error(`Post exceeds Telegram's ${MAX_TELEGRAM_LENGTH} character limit (${content.length} chars). Please shorten your post.`)
  }

  // Get the bot token from connected_accounts. This was .single() with no cap
  // and no account filter -- fine for one bot, but Pro/Agency plans sell up to
  // 5-10 connected accounts per platform, and a second connected Telegram bot
  // made .single() throw "multiple rows", failing every Telegram post with a
  // misleading "No Telegram account connected." An explicit accountId (same as
  // Bluesky/Mastodon/Twitter/LinkedIn) picks the right bot; otherwise fall back
  // to the most recently connected one instead of erroring.
  let acctQuery = getSupabaseAdmin()
    .from('connected_accounts')
    .select('access_token')
    .eq('user_id', userId)
    .eq('platform', 'telegram')

  if (accountId) acctQuery = acctQuery.eq('id', accountId)
  // Each workspace has its own bot. Until Dec 15, 2026 the newest bot was used
  // for every workspace, so one brand's posts went out with another's bot.
  else acctQuery = workspaceId ? acctQuery.eq('workspace_id', workspaceId) : acctQuery.is('workspace_id', null)

  const { data: account, error: accountError } = await acctQuery
    .order('created_at', { ascending: true }) // the default account (lib/post-accounts.ts)
    .limit(1)
    .maybeSingle()

  if (accountError || !account?.access_token) {
    throw new Error('No Telegram account connected. Go to Accounts to connect your Telegram bot.')
  }

  const botToken = account.access_token

  // Get the chat ID from destinations
  let chatId: string | null = null

  if (destinationId) {
    const { data: dest, error: destErr } = await getSupabaseAdmin()
      .from('post_destinations')
      .select('destination_id')
      .eq('id', destinationId)
      .eq('user_id', userId)
      .maybeSingle()
    if (destErr) console.warn('[Telegram] destination lookup failed:', destErr.message)
    chatId = dest?.destination_id || null
  }

  // Fall back to first saved Telegram destination
  if (!chatId) {
    const fallbackQuery = getSupabaseAdmin()
      .from('post_destinations')
      .select('destination_id')
      .eq('user_id', userId)
      .eq('platform', 'telegram')
    // This workspace's channel only (personal: workspace_id null).
    const scoped = workspaceId ? fallbackQuery.eq('workspace_id', workspaceId) : fallbackQuery.is('workspace_id', null)
    const { data: dest, error: fallbackErr } = await scoped
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()
    if (fallbackErr) console.warn('[Telegram] fallback destination lookup failed:', fallbackErr.message)
    chatId = dest?.destination_id || null
  }

  if (!chatId) {
    throw new Error(
      'No Telegram destination configured. Go to Accounts → Destinations to add your Telegram channel or group chat ID.'
    )
  }

  // If media attached, use sendPhoto / sendVideo / sendMediaGroup
  if (mediaUrls && mediaUrls.length > 0) {
    const caption   = content.slice(0, MAX_TELEGRAM_CAPTION_LEN)

    // Telegram fetches a file given by address only up to 20 MB, but takes an
    // upload of up to 50 MB (core.telegram.org/bots/api, "Sending files"). So
    // videos are uploaded, and photos stay by address.
    const videoFile = async (url: string) => {
      const video = await fetchVideo(url)
      const ext   = video.contentType === 'video/quicktime' ? 'mov' : video.contentType === 'video/webm' ? 'webm' : 'mp4'
      return { blob: new Blob([video.bytes], { type: video.contentType }), name: `video.${ext}` }
    }

    if (mediaUrls.length === 1) {
      // Single media — sendPhoto or sendVideo
      const url      = mediaUrls[0]
      let endpoint   = 'sendPhoto'
      let request: RequestInit = {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ chat_id: chatId, photo: url, caption, parse_mode: 'HTML' }),
      }
      if (isVideoUrl(url)) {
        const { blob, name } = await videoFile(url)
        const form = new FormData()
        form.append('chat_id', chatId)
        form.append('caption', caption)
        form.append('parse_mode', 'HTML')
        form.append('supports_streaming', 'true')
        form.append('video', blob, name)
        endpoint = 'sendVideo'
        request  = { method: 'POST', body: form }
      }

      const res = await fetch(`https://api.telegram.org/bot${botToken}/${endpoint}`, request)

      if (!res.ok) {
        const err    = await res.json().catch(() => ({}))
        const detail = err.description || `HTTP ${res.status}`
        console.error('[Telegram] Media send failed:', err)
        throw new Error(`Telegram post failed: ${detail}`)
      }

      const data = await res.json()
      const messageId = String(data.result?.message_id || Date.now())
      console.log(`[Telegram] Published media message ${messageId} to chat ${chatId}`)
      return messageId

    } else {
      // Multiple media — sendMediaGroup (up to 10). A video goes along as an
      // upload that the list names with attach://.
      const items = mediaUrls.slice(0, 10)
      const form = new FormData()
      const mediaGroup: Record<string, string>[] = []
      let uploads = 0
      for (let i = 0; i < items.length; i++) {
        const video = isVideoUrl(items[i])
        let media = items[i]
        if (video) {
          const { blob, name } = await videoFile(items[i])
          form.append(`file${i}`, blob, name)
          media = `attach://file${i}`
          uploads++
        }
        mediaGroup.push({ type: video ? 'video' : 'photo', media, ...(i === 0 ? { caption, parse_mode: 'HTML' } : {}) })
      }
      form.append('chat_id', chatId)
      form.append('media', JSON.stringify(mediaGroup))

      const res = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMediaGroup`,
        uploads > 0
          ? { method: 'POST', body: form }
          : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, media: mediaGroup }) },
      )

      if (!res.ok) {
        const err    = await res.json().catch(() => ({}))
        const detail = err.description || `HTTP ${res.status}`
        throw new Error(`Telegram media group failed: ${detail}`)
      }

      const data      = await res.json()
      const messageId = String(data.result?.[0]?.message_id || Date.now())
      console.log(`[Telegram] Published media group, first message ${messageId} to chat ${chatId}`)
      return messageId
    }
  }

  // Text-only post
  const res = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id:    chatId,
        text:       content,
        parse_mode: 'HTML',
      }),
    }
  )

  if (!res.ok) {
    const err    = await res.json().catch(() => ({}))
    const detail = err.description || `HTTP ${res.status}`
    console.error('[Telegram] Send failed:', err)

    if (res.status === 400 && err.description?.includes('chat not found')) {
      throw new Error(`Telegram: Chat not found. Verify the chat ID "${chatId}" is correct and the bot has been added to the chat.`)
    }
    if (res.status === 403) {
      throw new Error('Telegram: Bot was kicked from the chat or lacks permission to post. Re-add the bot and grant it admin rights.')
    }
    if (res.status === 401) {
      throw new Error('Telegram: Invalid bot token. Please reconnect your Telegram account.')
    }
    throw new Error(`Telegram post failed: ${detail}`)
  }

  const data      = await res.json()
  const messageId = String(data.result.message_id)
  console.log(`[Telegram] Published message ${messageId} to chat ${chatId}`)
  return messageId
}
