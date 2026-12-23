export const dynamic = 'force-dynamic'
export const maxDuration = 30
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { twitchAccount } from '@/lib/clips/twitch-account'
import { CLIP_LENGTHS } from '@/lib/clips/moments'
import { LIVE_CLIPS_A_DAY } from '@/lib/clips/live'

// Catch live (components/clips/CatchLive.tsx). POST asks Twitch to clip a live
// channel as the person who connected Twitch, through Twitch's own Create Clip.
// GET says which of those clips Twitch has finished.

const EVENT = 'live_clip'
/** The tab waits longer than this between clips of one channel; this stops two tabs. */
const SAME_CHANNEL_MS = 45_000

async function signedIn() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  return user
}

const reconnect = () => NextResponse.json({ error: 'Twitch needs you to connect again.', reconnect: true }, { status: 409 })

export async function POST(request: NextRequest) {
  const user = await signedIn()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null) as { channelId?: unknown; seconds?: unknown } | null
  const channelId = String(body?.channelId ?? '')
  const seconds = Number(body?.seconds)
  if (!/^\d{1,15}$/.test(channelId) || !(CLIP_LENGTHS as readonly number[]).includes(seconds)) {
    return NextResponse.json({ error: 'That channel or length is not valid.' }, { status: 400 })
  }

  const db = getSupabaseAdmin()
  const { data: today, error: countError } = await db.from('usage_events')
    .select('created_at, metadata').eq('user_id', user.id).eq('event_type', EVENT)
    .gte('created_at', new Date(Date.now() - 86_400_000).toISOString())
    .order('created_at', { ascending: false }).limit(LIVE_CLIPS_A_DAY)
  if (countError) {
    console.error('[capture] could not count today’s clips:', countError.message)
    return NextResponse.json({ error: 'Could not check your clips for today. The next moment will try again.' }, { status: 500 })
  }
  if (today.length >= LIVE_CLIPS_A_DAY) {
    return NextResponse.json({ error: `That is ${LIVE_CLIPS_A_DAY} live clips in 24 hours, the most we make in a day. Moments are still marked.`, stop: true }, { status: 429 })
  }
  const same = today.find(e => (e.metadata as { channel?: string } | null)?.channel === channelId)
  if (same && Date.now() - Date.parse(same.created_at) < SAME_CHANNEL_MS) {
    return NextResponse.json({ error: 'This moment was already clipped.' }, { status: 429 })
  }

  try {
    const account = await twitchAccount(db, user.id)
    if (!account) return NextResponse.json({ error: 'Connect Twitch first.', reconnect: true }, { status: 409 })
    const res = await account.call(`/clips?broadcaster_id=${channelId}&duration=${seconds}`, { method: 'POST' })
    if (res.status === 401) return reconnect()
    if (res.status === 403) return NextResponse.json({ error: 'This channel doesn’t let you make clips. Some only allow followers or subscribers.', blocked: true }, { status: 403 })
    if (res.status === 404) return NextResponse.json({ error: 'This channel isn’t live.', offline: true }, { status: 404 })
    const data = await res.json().catch(() => null) as { data?: { id?: string; edit_url?: string }[]; message?: string } | null
    const clip = data?.data?.[0]
    if (!res.ok || !clip?.id) {
      console.error('[capture] Twitch refused a clip:', res.status, data?.message)
      return NextResponse.json({ error: 'Twitch could not make that clip.' }, { status: 502 })
    }
    const { error } = await db.from('usage_events').insert({ user_id: user.id, event_type: EVENT, metadata: { channel: channelId } })
    if (error) console.warn('[capture] clip made but not counted:', error.message)
    return NextResponse.json({ id: clip.id, editUrl: clip.edit_url ?? null, left: LIVE_CLIPS_A_DAY - today.length - 1 })
  } catch (err) {
    console.error('[capture] failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Twitch did not answer. The next moment will try again.' }, { status: 502 })
  }
}

export async function GET(request: NextRequest) {
  const user = await signedIn()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const ids = (request.nextUrl.searchParams.get('ids') ?? '').split(',').filter(id => /^[\w-]{5,120}$/.test(id)).slice(0, 20)
  if (!ids.length) return NextResponse.json({ clips: [] })
  try {
    const account = await twitchAccount(getSupabaseAdmin(), user.id)
    if (!account) return reconnect()
    const res = await account.call(`/clips?${ids.map(id => `id=${encodeURIComponent(id)}`).join('&')}`)
    if (res.status === 401) return reconnect()
    if (!res.ok) throw new Error(`Get Clips answered ${res.status}`)
    const { data } = await res.json() as { data?: { id: string; url: string; title: string; thumbnail_url: string }[] }
    return NextResponse.json({ clips: (data ?? []).map(c => ({ id: c.id, url: c.url, title: c.title, thumb: c.thumbnail_url })) })
  } catch (err) {
    console.error('[capture] could not read clips:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Twitch did not answer.' }, { status: 502 })
  }
}
