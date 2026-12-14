export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'
import { normalizeTelegramChat } from '@/lib/telegram-chat'
import { checkChat } from '@/lib/telegram-chat-check'

/**
 * Adds a Telegram channel or group from the Destinations page. It used to be
 * written straight from the browser with no check, so private invite links,
 * names without an @, and channels where the bot wasn't an admin were saved,
 * and every post to them failed at its time (three outside accounts, Dec 2026).
 * Now it is read and checked the same way as the connect form (lib/telegram-chat-check.ts).
 */
export async function POST(request: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        },
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const typed = typeof body.chat === 'string' ? body.chat.trim() : ''
  const label = typeof body.label === 'string' ? body.label.trim() : ''
  const workspaceId: string | null = typeof body.workspaceId === 'string' && body.workspaceId ? body.workspaceId : null

  const chatId = normalizeTelegramChat(typed)
  if (!chatId) {
    return NextResponse.json({
      error: typed.includes('+')
        ? "A private invite link can't be used by a bot. Use the channel's @name, or its numeric chat ID (private ones start with -100)."
        : "That doesn't look like a channel name. Use @yourchannel or a numeric chat ID (private ones start with -100).",
    }, { status: 400 })
  }

  // The bot connected in this same scope is the one that will post.
  let botQuery = supabase
    .from('connected_accounts')
    .select('access_token, platform_user_id')
    .eq('user_id', user.id)
    .eq('platform', 'telegram')
  botQuery = (workspaceId ? botQuery.eq('workspace_id', workspaceId) : botQuery.is('workspace_id', null)) as typeof botQuery
  const { data: bots, error: botError } = await botQuery.limit(1)
  if (botError) {
    console.warn('[telegram destination] bot lookup failed:', botError.message)
    return NextResponse.json({ error: 'Could not load your Telegram bot. Try again.' }, { status: 500 })
  }
  const bot = bots?.[0]
  if (!bot?.access_token) {
    return NextResponse.json({ error: 'Connect your Telegram bot on the Accounts page first.' }, { status: 400 })
  }

  const checked = await checkChat(bot.access_token, chatId, Number(bot.platform_user_id))
  if ('error' in checked) return NextResponse.json({ error: checked.error }, { status: 400 })

  const { data, error } = await supabase
    .from('post_destinations')
    .insert({
      user_id: user.id,
      platform: 'telegram',
      label: label || checked.title || chatId,
      destination_id: chatId,
      webhook_url: null,
      workspace_id: workspaceId,
    })
    .select()
    .single()
  if (error) {
    console.warn('[telegram destination] insert failed:', error.message)
    return NextResponse.json({ error: 'Failed to save destination' }, { status: 500 })
  }
  return NextResponse.json({ destination: data })
}
