/**
 * The guided Telegram setup (components/TelegramConnectModal.tsx).
 *
 * Half of the people who pressed Connect on Telegram in the 30 days to Dec 18
 * never finished (12 tried, 6 connected), and the form recorded nothing about
 * why. The setup is now three steps with a check after each, and every refusal
 * is a `connect_failed` event with one of the codes below and the step it
 * happened on.
 */

export type TelegramFailCode =
  | 'empty_token'
  | 'bad_token_format'
  | 'invalid_token'
  | 'unreachable'
  | 'bot_taken'
  | 'bot_cooldown'
  | 'plan_limit'
  | 'empty_chat'
  | 'bad_chat_format'
  | 'chat_not_found'
  | 'not_admin'
  | 'save_failed'
  | 'unknown'

/** A BotFather token: the bot's numeric id, a colon, then about 35 characters. */
export function looksLikeBotToken(raw: string): boolean {
  return /^\d{5,15}:[A-Za-z0-9_-]{30,}$/.test(raw.trim())
}

/** People paste the whole BotFather message; keep only the token in it. */
export function extractBotToken(raw: string): string {
  const found = raw.match(/\d{5,15}:[A-Za-z0-9_-]{30,}/)
  return found ? found[0] : raw.trim()
}

/** Telegram's own link that opens "add this bot to a channel" with posting rights. */
export function addToChannelLink(botUsername: string): string {
  return `https://t.me/${encodeURIComponent(botUsername.replace(/^@/, ''))}?startchannel&admin=post_messages`
}

/** The same for a group. */
export function addToGroupLink(botUsername: string): string {
  return `https://t.me/${encodeURIComponent(botUsername.replace(/^@/, ''))}?startgroup&admin=post_messages`
}

/** A code from the route, or `unknown`, so the event never carries free text. */
export function failCode(value: unknown): TelegramFailCode {
  const codes: TelegramFailCode[] = ['empty_token', 'bad_token_format', 'invalid_token', 'unreachable', 'bot_taken', 'bot_cooldown', 'plan_limit', 'empty_chat', 'bad_chat_format', 'chat_not_found', 'not_admin', 'save_failed']
  return codes.includes(value as TelegramFailCode) ? (value as TelegramFailCode) : 'unknown'
}
