/**
 * Asks Telegram whether a bot can post into a chat, before anything is saved.
 * Shared by the connect form and the Destinations page, so a channel the bot
 * can't post to is refused where it is typed, not at the post's time.
 */
import { addedChats, botCanPost, isTheBotItself, type TelegramChat } from '@/lib/telegram-chat'

// Telegram answers in well under a second; a person is waiting on this.
export const TELEGRAM_TIMEOUT_MS = 8000

/** The chat's name, or why the bot can't post there. */
export async function checkChat(botToken: string, chatId: string, botId: number): Promise<{ title: string | null } | { error: string; code: 'chat_not_found' | 'is_the_bot' | 'not_admin' | 'invalid_token' | 'unreachable' }> {
  const api = async (method: string, query: string) => {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}?${query}`, { signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS) })
    const answer = await res.json()
    // Busy or broken says nothing about the channel. Only a real answer may refuse one.
    if (!answer.ok && (answer.error_code === 429 || answer.error_code >= 500)) throw new Error(`${method}: ${answer.description}`)
    return answer
  }
  try {
    const chat = await api('getChat', `chat_id=${encodeURIComponent(chatId)}`)
    if (chat.error_code === 401) return { error: 'Telegram no longer accepts this bot\u2019s token. Connect the bot again in Accounts.', code: 'invalid_token' }
    if (!chat.ok) return { error: "Telegram can't find that chat. Check the name, and add your bot to it first.", code: 'chat_not_found' }
    const { type, title, username } = chat.result
    if (isTheBotItself(chat.result, botId)) {
      return { error: "That's your bot, not a channel. Add the bot to your channel or group first, then enter the channel's own @name.", code: 'is_the_bot' }
    }
    if (type !== 'private') {
      const member = await api('getChatMember', `chat_id=${encodeURIComponent(chatId)}&user_id=${botId}`)
      if (!botCanPost(type, member.ok ? member.result : null)) {
        return { error: `Your bot can't post there yet. Add it to the ${type === 'channel' ? 'channel as an admin' : 'group'}, then try again.`, code: 'not_admin' }
      }
    }
    return { title: title ?? username ?? null }
  } catch (err) {
    console.warn('[telegram connect] chat check failed:', err instanceof Error ? err.message : err)
    return { error: "Couldn't reach Telegram to check that chat. Try again.", code: 'unreachable' }
  }
}

/**
 * Where this bot can post right now, found by asking Telegram. No offset is
 * sent, so nothing is marked as read, and no allowed_updates, so the bot's own
 * settings stay as they are. A bot that uses a webhook answers with an error
 * here; the person types the channel instead.
 */
export async function findChats(botToken: string, botId: number): Promise<TelegramChat[]> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates`, { signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS) })
    const data = await res.json()
    if (!data.ok) {
      console.warn('[telegram connect] getUpdates refused:', data.error_code, data.description)
      return []
    }
    const checked = await Promise.all(addedChats(data.result).slice(0, 5).map(async chat => {
      const answer = await checkChat(botToken, chat.id, botId)
      return 'error' in answer ? null : { ...chat, title: answer.title || chat.title }
    }))
    return checked.filter((chat): chat is TelegramChat => chat !== null)
  } catch (err) {
    console.warn('[telegram connect] getUpdates failed:', err instanceof Error ? err.message : err)
    return []
  }
}
