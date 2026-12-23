/**
 * The channel or group a Telegram bot posts into (post_destinations).
 *
 * Connecting Telegram used to save only the bot, so setup called it connected
 * and the first post failed at its time with nowhere to go. The connect form
 * now takes the channel too; these two functions read what was typed and say
 * whether the bot can post there. scripts/test-telegram-chat.mjs covers them.
 */

/**
 * What someone typed ("@name", "name", "t.me/name" or a numeric chat ID) as
 * the chat_id Telegram takes, or null when it can't be one. Private invite
 * links (t.me/+abc) can't be used by a bot: those need the numeric ID.
 */
export function normalizeTelegramChat(input: string): string | null {
  let s = (input ?? '').trim()
  if (!s) return null
  const link = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/(?:s\/)?([A-Za-z0-9_]+)\/?$/i)
  if (link) s = link[1]
  if (/^-?\d+$/.test(s)) return s
  s = s.replace(/^@/, '')
  return /^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(s) ? `@${s}` : null
}

export type TelegramMember = { status: string; can_post_messages?: boolean; can_send_messages?: boolean }

/**
 * Can the bot post there? `type` is getChat's chat type and `member` is
 * getChatMember's answer for the bot (null when Telegram refused to give it,
 * which it does for a channel the bot isn't an admin of).
 */
export function botCanPost(type: string, member: TelegramMember | null): boolean {
  if (type === 'private') return true
  if (!member) return false
  if (type === 'channel') {
    return member.status === 'creator' || (member.status === 'administrator' && member.can_post_messages !== false)
  }
  if (member.status === 'restricted') return member.can_send_messages !== false
  return ['creator', 'administrator', 'member'].includes(member.status)
}

export interface TelegramChat { id: string; title: string; type: string }

type ChatUpdate = {
  my_chat_member?: { chat?: { id?: number; type?: string; title?: string }; new_chat_member?: { status?: string } }
  message?: { chat?: { id?: number }; migrate_to_chat_id?: number }
}

/**
 * The channels and groups a bot has been added to, newest first, read from
 * Telegram's getUpdates. Telegram tells a bot about each one (`my_chat_member`),
 * so nobody has to type a channel's name or find a private channel's -100 id.
 * Only those are read; the messages in the same answer are ignored.
 */
export function addedChats(updates: unknown): TelegramChat[] {
  const chats = new Map<string, TelegramChat>()
  for (const update of Array.isArray(updates) ? updates as ChatUpdate[] : []) {
    // A group that became a supergroup has a new id; the old one is dead.
    if (update?.message?.migrate_to_chat_id && update.message.chat?.id) chats.delete(String(update.message.chat.id))
    const chat = update?.my_chat_member?.chat
    if (!chat?.id || !chat.type || chat.type === 'private') continue
    const id = String(chat.id)
    chats.delete(id)
    const status = update.my_chat_member?.new_chat_member?.status
    if (!status || status === 'left' || status === 'kicked') continue
    chats.set(id, { id, title: chat.title || id, type: chat.type })
  }
  return Array.from(chats.values()).reverse()
}
