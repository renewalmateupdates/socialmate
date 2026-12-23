export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'
import { liveNow, twitchConfigured } from '@/lib/twitch'
import { LIVE_MAX_CHANNELS, channelName } from '@/lib/clips/live'

// Which of these Twitch channels exist, and which are live now (Catch live).
// The tab asks when a channel is added and every few minutes while it is on
// screen (hooks/useVisiblePoll.ts).
export async function GET(request: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!twitchConfigured()) return NextResponse.json({ error: 'Twitch is not set up.' }, { status: 503 })

  const logins = Array.from(new Set((request.nextUrl.searchParams.get('channels') ?? '').split(',').map(channelName).filter(Boolean))).slice(0, LIVE_MAX_CHANNELS)
  if (!logins.length) return NextResponse.json({ channels: [] })
  try {
    return NextResponse.json({ channels: await liveNow(logins) })
  } catch (err) {
    console.error('[clips/live]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Twitch did not answer. Try again in a minute.' }, { status: 502 })
  }
}
