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
  | 'is_the_bot'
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
  if (found) return found[0]
  // A token alone, broken by a space, a line break or a mark nobody can see.
  const joined = raw.replace(/[\s\u200B-\u200F\u2060\uFEFF]/g, '')
  return looksLikeBotToken(joined) ? joined : raw.trim()
}

/** What was pasted where the token goes, when it isn't one. */
export function tokenFormatProblem(raw: string): string {
  const s = raw.trim()
  if (/^(@|(https?:\/\/)?t\.me\/)/i.test(s) || /^\w+bot$/i.test(s)) {
    return "That's the bot's name. The token is in the same @BotFather message, under \"Use this token to access the HTTP API\"."
  }
  if (/^\d{5,15}:/.test(s)) return 'Part of the token is missing. In @BotFather, tap the token once to copy all of it, then paste it here.'
  return "That doesn't look like a bot token. In @BotFather, send /newbot and pick a name. Its last reply has the token: a number, a colon, then a long code."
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
  const codes: TelegramFailCode[] = ['empty_token', 'bad_token_format', 'invalid_token', 'unreachable', 'bot_taken', 'bot_cooldown', 'plan_limit', 'empty_chat', 'bad_chat_format', 'chat_not_found', 'is_the_bot', 'not_admin', 'save_failed']
  return codes.includes(value as TelegramFailCode) ? (value as TelegramFailCode) : 'unknown'
}

/**
 * The form's place, kept while the person is away in Telegram. The setup sends
 * people out twice, and a phone may reload the page behind them, which dropped
 * the token and closed the form. It holds a bot token, so it lives in this
 * tab's sessionStorage only, belongs to one person and workspace, expires, and
 * is removed when the form closes.
 */
export const TELEGRAM_DRAFT_KEY = 'sm_telegram_setup'
export const TELEGRAM_DRAFT_MAX_AGE_MS = 30 * 60 * 1000

export interface TelegramDraft { userId: string; workspaceId: string | null; step: 1 | 2; botToken: string; botName: string | null; at: number }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const tabStore = (): Store => sessionStorage

export function saveTelegramDraft(draft: Omit<TelegramDraft, 'at'>, store: () => Store = tabStore, now: number = Date.now()): void {
  try { store().setItem(TELEGRAM_DRAFT_KEY, JSON.stringify({ ...draft, at: now })) } catch { /* storage refused */ }
}

export function clearTelegramDraft(store: () => Store = tabStore): void {
  try { store().removeItem(TELEGRAM_DRAFT_KEY) } catch { /* storage refused */ }
}

export function readTelegramDraft(userId: string | null | undefined, workspaceId: string | null, store: () => Store = tabStore, now: number = Date.now()): TelegramDraft | null {
  if (!userId) return null
  try {
    const d = JSON.parse(store().getItem(TELEGRAM_DRAFT_KEY) || 'null') as TelegramDraft | null
    if (!d || d.userId !== userId || (d.workspaceId ?? null) !== workspaceId) return null
    if (typeof d.at !== 'number' || now - d.at > TELEGRAM_DRAFT_MAX_AGE_MS) return null
    if (typeof d.botToken !== 'string') return null
    // Step 2 needs a token that was checked.
    const step = d.step === 2 && looksLikeBotToken(d.botToken) ? 2 : 1
    return { ...d, step, botName: typeof d.botName === 'string' ? d.botName : null }
  } catch {
    return null
  }
}
