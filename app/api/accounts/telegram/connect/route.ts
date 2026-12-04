export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { checkReconnect, markConnected } from '@/lib/platform-jail'
import { checkAccountSlot } from '@/lib/account-limits'
import { botCanPost, normalizeTelegramChat } from '@/lib/telegram-chat'
import { getSignedInUser } from '@/lib/mfa'

// Telegram answers in well under a second; a person is waiting on this.
const TELEGRAM_TIMEOUT_MS = 8000

/** The chat's name, or why the bot can't post there. */
async function checkChat(botToken: string, chatId: string, botId: number): Promise<{ title: string | null } | { error: string }> {
  const api = async (method: string, query: string) => {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}?${query}`, { signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS) })
    return res.json()
  }
  try {
    const chat = await api('getChat', `chat_id=${encodeURIComponent(chatId)}`)
    if (!chat.ok) return { error: "Telegram can't find that chat. Check the name, and add your bot to it first." }
    const { type, title, username } = chat.result
    if (type !== 'private') {
      const member = await api('getChatMember', `chat_id=${encodeURIComponent(chatId)}&user_id=${botId}`)
      if (!botCanPost(type, member.ok ? member.result : null)) {
        return { error: `Your bot can't post there yet. Add it to the ${type === 'channel' ? 'channel as an admin' : 'group'}, then try again.` }
      }
    }
    return { title: title ?? username ?? null }
  } catch (err) {
    console.warn('[telegram connect] chat check failed:', err instanceof Error ? err.message : err)
    return { error: "Couldn't reach Telegram to check that chat. Try again." }
  }
}

export async function POST(request: NextRequest) {
  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json()
  const { botToken, workspaceId } = body
  const typedChat = typeof body.chat === 'string' ? body.chat.trim() : ''

  if (!botToken) {
    return NextResponse.json({ error: 'Bot token is required' }, { status: 400 })
  }
  const chatId = typedChat ? normalizeTelegramChat(typedChat) : null
  if (typedChat && !chatId) {
    return NextResponse.json({ error: "That doesn't look like a channel name. Use @yourchannel or a numeric chat ID (private ones start with -100)." }, { status: 400 })
  }

  // Verify token against Telegram API
  let verifyRes: Response
  try {
    verifyRes = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, { signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS) })
  } catch (err) {
    console.warn('[telegram connect] getMe failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "Couldn't reach Telegram. Try again." }, { status: 502 })
  }

  if (!verifyRes.ok) {
    return NextResponse.json({ error: 'Invalid bot token. Check it and try again.' }, { status: 400 })
  }

  const { ok, result } = await verifyRes.json()

  if (!ok || !result) {
    return NextResponse.json({ error: 'Invalid bot token. Check it and try again.' }, { status: 400 })
  }

  const { id, username, first_name } = result
  const account_name = username || first_name || 'Telegram Bot'
  const platform_user_id = String(id)

  // One owner per Telegram bot, and a 45-day pause before a different SocialMate
  // user can pick it up. Reconnecting your own is always allowed.
  const verdict = await checkReconnect('telegram', platform_user_id, user.id)
  if (!verdict.allowed) {
    if (verdict.reason === 'already_connected') {
      return NextResponse.json({ error: 'This Telegram bot is already connected to another SocialMate account.' }, { status: 409 })
    }
    const until = new Date(verdict.until).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    return NextResponse.json({
      error: `This Telegram bot was recently disconnected from another SocialMate account. It can be connected to a new one on ${until}.`,
      cooldown_until: verdict.until,
    }, { status: 429 })
  }

  // Check for existing account in THIS workspace (or personal if no workspaceId)
  let existingQuery = supabase
    .from('connected_accounts')
    .select('id')
    .eq('user_id', user.id)
    .eq('platform', 'telegram')
    .eq('platform_user_id', platform_user_id)

  if (workspaceId) {
    existingQuery = existingQuery.eq('workspace_id', workspaceId) as typeof existingQuery
  } else {
    existingQuery = existingQuery.is('workspace_id', null) as typeof existingQuery
  }

  const { data: existing } = await existingQuery.maybeSingle()

  // Plan cap on connected accounts per platform. Reconnecting an account this
  // workspace already holds is a token refresh, not a new slot, so it passes.
  if (!existing) {
    const slot = await checkAccountSlot(user.id, 'telegram', workspaceId ?? null, platform_user_id)
    if (!slot.allowed) {
      return NextResponse.json({
        error: `Your ${slot.plan} plan allows ${slot.limit} telegram account${slot.limit === 1 ? '' : 's'}. Disconnect one first, or upgrade.`,
        code:  'plan_limit',
      }, { status: 403 })
    }
  }

  // Checked before anything is saved, so a wrong channel changes nothing.
  let chatTitle: string | null = null
  if (chatId) {
    const checked = await checkChat(botToken, chatId, id)
    if ('error' in checked) return NextResponse.json({ error: checked.error }, { status: 400 })
    chatTitle = checked.title
  }

  if (existing) {
    const { error: updateError } = await supabase
      .from('connected_accounts')
      .update({
        access_token: botToken,
        account_name,
      })
      .eq('id', existing.id)
    if (updateError) {
      console.error('Telegram DB error:', updateError)
      return NextResponse.json({ error: 'Failed to save account' }, { status: 500 })
    }
  } else {
    const { error: dbError } = await supabase
      .from('connected_accounts')
      .insert({
        user_id:          user.id,
        platform:         'telegram',
        platform_user_id,
        account_name,
        profile_image_url: null,
        access_token:     botToken,
        refresh_token:    null,
        scope:            'bot',
        workspace_id:     workspaceId ?? null,
      })

    if (dbError) {
      console.error('Telegram DB error:', dbError)
      return NextResponse.json({ error: 'Failed to save account' }, { status: 500 })
    }
  }

  await markConnected('telegram', platform_user_id, user.id)

  // The channel to post into, in the same shape as the other destinations.
  let channelSaved = false
  if (chatId) {
    let sameQuery = supabase
      .from('post_destinations')
      .select('id')
      .eq('user_id', user.id)
      .eq('platform', 'telegram')
      .eq('destination_id', chatId)
    sameQuery = (workspaceId ? sameQuery.eq('workspace_id', workspaceId) : sameQuery.is('workspace_id', null)) as typeof sameQuery
    const { data: same, error: sameError } = await sameQuery.limit(1)
    if (sameError) console.warn('[telegram connect] destination lookup failed:', sameError.message)
    if (same?.length) {
      channelSaved = true
    } else {
      const { error: destError } = await supabase.from('post_destinations').insert({
        user_id:        user.id,
        platform:       'telegram',
        label:          chatTitle || chatId,
        destination_id: chatId,
        webhook_url:    null,
        workspace_id:   workspaceId ?? null,
      })
      if (destError) console.error('[telegram connect] saving the channel failed:', destError.message)
      else channelSaved = true
    }
  }

  return NextResponse.json({ success: true, username: account_name, channelSaved })
}