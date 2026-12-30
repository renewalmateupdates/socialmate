import { PLATFORM_TEXT_LIMITS } from '@/lib/post-length'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { call, send } from './http'
import { UnconfirmedPublishError } from './retry'
import { isVideoUrl, videoExt } from './video'
import { fetchVideo } from './video-file'


const MAX_TELEGRAM_LENGTH      = PLATFORM_TEXT_LIMITS.telegram
const MAX_TELEGRAM_CAPTION_LEN = 1024

/** Telegram's refusal, in words the person can act on. */
async function telegramProblem(res: Response, chatId: string): Promise<Error> {
  const err  = await res.json().catch(() => ({}))
  const said = String(err.description || `HTTP ${res.status}`)
  console.error('[Telegram] refused:', res.status, said)
  if (said.includes('chat not found')) {
    return new Error(`Telegram: Chat not found. Verify the chat ID "${chatId}" is correct and the bot has been added to the chat.`)
  }
  // The saved channel is the bot itself (lib/telegram-chat.ts, isTheBotItself).
  if (/messages to (the |other )?bots?\b/i.test(said)) {
    return new Error("Telegram: Posts are set to go to your bot itself, and a bot can't message itself. In Accounts, open Destinations and add your channel or group instead, then remove the bot's entry.")
  }
  if (res.status === 403 || /administrator rights|not enough rights/i.test(said)) {
    return new Error('Telegram: Bot was kicked from the chat or lacks permission to post. Re-add the bot and grant it admin rights.')
  }
  if (res.status === 401) {
    return new Error('Telegram: Invalid bot token. Please reconnect your Telegram account.')
  }
  return new Error(`Telegram post failed: ${said}`)
}

/** The ids of the messages a send made: one, or one for each file in a group. */
async function messageIds(res: Response): Promise<number[]> {
  const { result } = await res.json().catch(() => ({}))
  return [result ?? []].flat().map((m: { message_id?: unknown }) => Number(m.message_id)).filter(Boolean)
}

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

  const chat = chatId
  const api  = (method: string) => `https://api.telegram.org/bot${botToken}/${method}`
  const json = (body: unknown): RequestInit => ({
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const post = async (method: string, request: RequestInit): Promise<number[]> => {
    const res = await send('Telegram', api(method), request)
    if (!res.ok) throw await telegramProblem(res, chat)
    const ids = await messageIds(res)
    console.log(`[Telegram] ${method} published ${ids.join(', ')} to chat ${chat}`)
    return ids
  }
  // No parse_mode: what the person typed is what goes out. Sent as HTML until
  // Dec 24, 2026, so a post with "<3" in it would have been refused.
  const postText = () => post('sendMessage', json({ chat_id: chat, text: content }))
  const idOf = (ids: number[]) => String(ids[0] ?? Date.now())

  const files = (mediaUrls ?? []).slice(0, 10)
  if (files.length === 0) return idOf(await postText())

  // Telegram takes 1,024 characters with a file and 4,096 on their own, so
  // longer text follows the file as its own message. It used to be cut off.
  const caption = content.length <= MAX_TELEGRAM_CAPTION_LEN ? content : ''
  const ids = await postFiles(caption)
  if (caption === content) return idOf(ids)
  try {
    await postText()
  } catch (err) {
    if (err instanceof UnconfirmedPublishError) throw err
    // The file is in the channel without its words. Take it back, so that
    // pressing Retry doesn't leave two of them.
    const undone = await call('Telegram', api('deleteMessages'), json({ chat_id: chat, message_ids: ids })).catch(() => null)
    if (undone?.ok) throw err
    throw new Error('Telegram took the file but not the text. Delete the file in your channel, then press Retry.')
  }
  return idOf(ids)

  async function postFiles(words: string): Promise<number[]> {
    // Telegram fetches a file given by address only up to 20 MB, but takes an
    // upload of up to 50 MB (core.telegram.org/bots/api, "Sending files"). So
    // videos are uploaded, and photos stay by address.
    const videoFile = async (url: string) => {
      const video = await fetchVideo(url)
      return { blob: video, name: `video.${videoExt(video.type)}` }
    }

    if (files.length === 1) {
      if (!isVideoUrl(files[0])) return post('sendPhoto', json({ chat_id: chat, photo: files[0], caption: words }))
      const { blob, name } = await videoFile(files[0])
      const form = new FormData()
      form.append('chat_id', chat)
      form.append('caption', words)
      form.append('supports_streaming', 'true')
      form.append('video', blob, name)
      return post('sendVideo', { method: 'POST', body: form })
    }

    // Several files: sendMediaGroup (up to 10). A video goes along as an upload
    // that the list names with attach://.
    const form = new FormData()
    const group: Record<string, string>[] = []
    let uploads = 0
    for (let i = 0; i < files.length; i++) {
      const video = isVideoUrl(files[i])
      let media = files[i]
      if (video) {
        const { blob, name } = await videoFile(files[i])
        form.append(`file${i}`, blob, name)
        media = `attach://file${i}`
        uploads++
      }
      group.push({ type: video ? 'video' : 'photo', media, ...(i === 0 && words ? { caption: words } : {}) })
    }
    if (uploads === 0) return post('sendMediaGroup', json({ chat_id: chat, media: group }))
    form.append('chat_id', chat)
    form.append('media', JSON.stringify(group))
    return post('sendMediaGroup', { method: 'POST', body: form })
  }
}
