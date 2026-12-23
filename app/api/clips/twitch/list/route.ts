export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'
import { twitchAccount } from '@/lib/clips/twitch-account'

export async function GET() {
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
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let clipsRes: Response
  try {
    const account = await twitchAccount(supabase, user.id)
    if (!account) return NextResponse.json({ error: 'Twitch not connected' }, { status: 404 })
    clipsRes = await account.call(`/clips?broadcaster_id=${account.channelId}&first=20`)
  } catch (err) {
    console.error('[Twitch Clips]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Twitch did not answer. Try again in a minute.' }, { status: 502 })
  }
  if (clipsRes.status === 401) return NextResponse.json({ error: 'token_expired' }, { status: 401 })
  if (!clipsRes.ok) {
    const err = await clipsRes.json().catch(() => ({}))
    console.error('[Twitch Clips] Fetch failed:', err)
    return NextResponse.json({ error: 'Failed to fetch clips' }, { status: 502 })
  }

  const { data: rawClips } = await clipsRes.json()

  const clips = (rawClips || []).map((c: any) => ({
    id:            c.id,
    title:         c.title,
    thumbnail_url: c.thumbnail_url,
    url:           c.url,
    view_count:    c.view_count,
    duration:      c.duration,
    created_at:    c.created_at,
  }))

  return NextResponse.json({ clips })
}
