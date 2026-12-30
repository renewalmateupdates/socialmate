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
  // "Copy link" on any post in a private channel gives t.me/c/<id>/<post>, and
  // Telegram Web shows the id after the #. Both are the only id people can see.
  const inside = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/c\/(\d+)(?:\/\d+)*\/?(?:\?.*)?$/i)
  if (inside) return `-100${inside[1]}`
  const web = s.match(/^(?:https?:\/\/)?web\.telegram\.org\/[ak]\/#(-?\d+|@\w+)$/i)
  if (web) s = web[1].startsWith('-') && !web[1].startsWith('-100') ? `-100${web[1].slice(1)}` : web[1]
  // A link to one post in a public channel names the channel too.
  s = s.replace(/^((?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/[A-Za-z][A-Za-z0-9_]+)\/\d+\/?(?:\?.*)?$/i, '$1')
  const link = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/(?:s\/)?([A-Za-z0-9_]+)\/?$/i)
  if (link) s = link[1]
  if (/^-?\d+$/.test(s)) return s
  s = s.replace(/^@/, '')
  return /^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(s) ? `@${s}` : null
}

/**
 * What was wrong with an address normalizeTelegramChat refused, in words that
 * say what to do next. One person met the same "doesn't look like a channel
 * name" 17 times in 20 minutes (Dec 26, 2026).
 */
export function chatFormatProblem(input: string): string {
  const s = (input ?? '').trim()
  if (/(t\.me|telegram\.me)\/(\+|joinchat)/i.test(s)) {
    return "That's an invite link, and bots can't use those. Open any post in the channel, choose Copy Link, and paste that here."
  }
  if (/\d{5,15}:[A-Za-z0-9_-]{20,}/.test(s)) return "That's your bot's token. This box needs the channel or group your bot posts to."
  if (/\s/.test(s)) return "That's the channel's title. Paste its @name, or open any post in it, choose Copy Link, and paste that."
  return "That doesn't look like a channel. Use its @name, or open any post in it, choose Copy Link, and paste that."
}

/**
 * Is this the bot's own address? Telegram finds it and calls it a private chat,
 * so it passed the check, and every post to it was refused: a bot can't message
 * itself. Three people's first post was lost that way in December 2026.
 */
export function isTheBotItself(chat: { id?: number; type?: string }, botId: number): boolean {
  return chat.type === 'private' && Number(chat.id) === Number(botId)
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
