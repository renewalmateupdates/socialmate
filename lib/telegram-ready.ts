import type { SupabaseClient } from '@supabase/supabase-js'
import type { AccountScope } from '@/lib/team-workspaces'
import { checkChat } from '@/lib/telegram-chat-check'

/**
 * Can this post reach its Telegram channel? Asked when a post is scheduled, so the
 * person hears now and not at the post's time.
 *
 * Of 17 people who ever sent a Telegram post, 7 had one arrive by Jan 1, 2027. The six
 * who were refused found out hours later, if at all, and none of them posted again.
 * An answer we can't get (Telegram slow, a failed lookup) holds nothing back: the
 * publisher says it properly if it is real.
 */

/** A channel that just answered yes isn't asked again for each post of a bulk upload. */
const fine = new Map<string, number>()
const FINE_FOR_MS = 60_000

function telegramRows(db: SupabaseClient, ownerId: string, workspaceId: string | null, table: string, columns: string) {
  const q = db.from(table).select(columns).eq('user_id', ownerId).eq('platform', 'telegram')
  return workspaceId ? q.eq('workspace_id', workspaceId) : q.is('workspace_id', null)
}

export async function telegramNotReady(
  db: SupabaseClient, scope: Pick<AccountScope, 'ownerId' | 'accountWorkspaceId'>, accountId?: string, destinationId?: string,
): Promise<string | null> {
  const mine = (table: string, columns: string) => telegramRows(db, scope.ownerId, scope.accountWorkspaceId, table, columns)
  // The same bot and channel the publisher picks (lib/publish/telegram.ts): the ones named, or the first.
  const [bots, chats] = await Promise.all([
    mine('connected_accounts', 'id, access_token, platform_user_id').order('created_at', { ascending: true }),
    mine('post_destinations', 'id, destination_id').order('created_at', { ascending: true }),
  ])
  if (bots.error || chats.error) {
    console.warn('[telegram ready] lookup failed:', bots.error?.message ?? chats.error?.message)
    return null
  }
  type Bot = { id: string; access_token: string | null; platform_user_id: string }
  type Chat = { id: string; destination_id: string | null }
  const allBots = (bots.data ?? []) as unknown as Bot[], allChats = (chats.data ?? []) as unknown as Chat[]
  const bot = allBots.find(b => b.id === accountId) ?? allBots[0]
  const chat = allChats.find(c => c.id === destinationId) ?? allChats[0]
  if (!bot?.access_token || !chat?.destination_id) return null // lib/connected-platforms.ts has already said so

  const key = `${bot.id} ${chat.destination_id}`
  if ((fine.get(key) ?? 0) > Date.now()) return null
  const answer = await checkChat(bot.access_token, chat.destination_id, Number(bot.platform_user_id))
  if (!('error' in answer)) {
    if (fine.size > 500) fine.clear()
    fine.set(key, Date.now() + FINE_FOR_MS)
    return null
  }
  if (answer.code === 'unreachable') return null
  return `This can't go out to Telegram yet. ${answer.error}`
}

/**
 * Someone just saved a channel that works, so the ones this bot can't reach go.
 * The first saved channel is where a post goes by default, so an old entry for the
 * bot itself kept winning: five of the six people refused in December 2026 would have
 * reconnected and been refused again.
 *
 * Only what Telegram itself says can't be reached, asked with this bot. With a second
 * bot in the same workspace an entry may be that one's, so nothing is touched. Never
 * fails the connect it follows.
 */
export async function dropDeadChannels(
  db: SupabaseClient, ownerId: string, workspaceId: string | null, bot: { token: string; id: number }, working: string,
): Promise<number> {
  const [bots, chats] = await Promise.all([
    telegramRows(db, ownerId, workspaceId, 'connected_accounts', 'id'),
    telegramRows(db, ownerId, workspaceId, 'post_destinations', 'id, destination_id'),
  ])
  if (bots.error || chats.error) {
    console.warn('[telegram ready] dead channels not looked up:', bots.error?.message ?? chats.error?.message)
    return 0
  }
  if ((bots.data ?? []).length !== 1) return 0
  const saved = (chats.data ?? []) as unknown as { id: string; destination_id: string | null }[]
  const others = saved.filter(c => c.destination_id && c.destination_id !== working).slice(0, 10)
  const answers = await Promise.all(others.map(c => checkChat(bot.token, c.destination_id as string, bot.id)))
  const dead = others.filter((_, i) => {
    const a = answers[i]
    return 'error' in a && (a.code === 'is_the_bot' || a.code === 'chat_not_found')
  }).map(c => c.id)
  if (!dead.length) return 0
  const { error } = await db.from('post_destinations').delete().eq('user_id', ownerId).in('id', dead)
  if (error) { console.warn('[telegram ready] dead channels not removed:', error.message); return 0 }
  return dead.length
}
