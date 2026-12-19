/**
 * Asks Telegram whether a bot can post into a chat, before anything is saved.
 * Shared by the connect form and the Destinations page, so a channel the bot
 * can't post to is refused where it is typed, not at the post's time.
 */
import { botCanPost } from '@/lib/telegram-chat'

// Telegram answers in well under a second; a person is waiting on this.
export const TELEGRAM_TIMEOUT_MS = 8000

/** The chat's name, or why the bot can't post there. */
export async function checkChat(botToken: string, chatId: string, botId: number): Promise<{ title: string | null } | { error: string; code: 'chat_not_found' | 'not_admin' | 'unreachable' }> {
  const api = async (method: string, query: string) => {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}?${query}`, { signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS) })
    return res.json()
  }
  try {
    const chat = await api('getChat', `chat_id=${encodeURIComponent(chatId)}`)
    if (!chat.ok) return { error: "Telegram can't find that chat. Check the name, and add your bot to it first.", code: 'chat_not_found' }
    const { type, title, username } = chat.result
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

