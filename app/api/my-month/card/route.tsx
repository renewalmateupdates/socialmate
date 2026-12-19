// PNG of the signed-in person's month (1200x630). Their own posts only.
export const dynamic = 'force-dynamic'
import { ImageResponse } from 'next/og'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getSignedInUser } from '@/lib/mfa'
import { currentMonth, monthBounds, monthName, monthStats, platformLabel, type MonthPost } from '@/lib/my-month'

export async function GET(req: Request) {
  const cookieStore = await cookies()
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
  })
  // ?demo=1 draws sample numbers on a local dev server only, to check the layout.
  const demo = process.env.NODE_ENV !== 'production' && new URL(req.url).searchParams.get('demo') === '1'
  const { data: { user } } = demo ? { data: { user: null } } : await getSignedInUser(supabase)
  if (!user && !demo) return new Response('Sign in first', { status: 401 })

  const asked = new URL(req.url).searchParams.get('m')
  const month = asked && /^\d{4}-\d{2}$/.test(asked) ? asked : currentMonth()
  const { start, end } = monthBounds(month)
  const { data, error } = demo
    ? { data: [{ platforms: ['bluesky', 'twitter', 'tiktok'], published_at: `${month}-03T12:00:00Z` }, { platforms: ['bluesky', 'linkedin'], published_at: `${month}-09T12:00:00Z` }], error: null }
    : await supabase.from('posts').select('platforms,published_at')
    .eq('user_id', user!.id).eq('status', 'published').gte('published_at', start).lt('published_at', end).limit(1000)
  if (error) { console.warn('[my-month] posts read failed', error.message); return new Response('Could not read posts', { status: 500 }) }
  const s = monthStats(month, (data ?? []) as MonthPost[])

  const tomo = `data:image/svg+xml;base64,${readFileSync(join(process.cwd(), 'public/tomo', s.posts > 0 ? 'desk-celebrating.svg' : 'desk.svg')).toString('base64')}`
  const tile = (value: string, label: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', background: '#1A1714', border: '2px solid #3A322B', borderRadius: 24, padding: '22px 28px', minWidth: 200 }}>
      <div style={{ fontSize: 64, fontWeight: 800, color: '#fff', lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 24, color: '#B7A99A', marginTop: 10 }}>{label}</div>
    </div>
  )
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#0D0B0A', padding: 56, fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 24, color: '#EAC020', letterSpacing: 4, textTransform: 'uppercase' }}>My month on SocialMate</div>
          <div style={{ fontSize: 60, fontWeight: 800, color: '#fff', marginTop: 8 }}>{monthName(month)}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tomo} width={330} height={220} alt="" />
      </div>
      <div style={{ display: 'flex', gap: 20, marginTop: 28 }}>
        {tile(String(s.posts), s.posts === 1 ? 'post published' : 'posts published')}
        {tile(String(s.activeDays), s.activeDays === 1 ? 'day posted' : 'days posted')}
        {tile(String(s.platforms.length), s.platforms.length === 1 ? 'platform' : 'platforms')}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 'auto' }}>
        <div style={{ fontSize: 26, color: '#D8CBBE', maxWidth: 820 }}>{s.platforms.map(platformLabel).join(' · ') || 'First post coming up'}</div>
        <div style={{ fontSize: 28, fontWeight: 700, color: '#EAC020' }}>socialmate.studio</div>
      </div>
    </div>,
    { width: 1200, height: 630, headers: { 'Cache-Control': 'private, no-store' } },
  )
}
