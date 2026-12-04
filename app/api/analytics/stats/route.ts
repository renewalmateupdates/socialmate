export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'

function getSupabase() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: async () => (await cookies()).getAll(),
        setAll: async (cookiesToSet) => {
          const store = await cookies()
          cookiesToSet.forEach(({ name, value, options }) => store.set(name, value, options))
        },
      },
    }
  )
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export async function GET() {
  const supabase = getSupabase()
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // select('*') rather than an explicit column list — bluesky_stats used to be
  // handled with a fallback query for exactly this reason, but an explicit list
  // silently drops any column it doesn't name (mastodon_stats and the
  // auto-populated analytics column were both missing from the engagement
  // numbers shown here because of that, not because the data didn't exist).
  const { data: postsData, error: statsError } = await supabase
    .from('posts')
    .select('*')
    .eq('user_id', user.id)
    .order('published_at', { ascending: false })

  if (statsError) return NextResponse.json({ error: statsError.message }, { status: 500 })
  const allPosts = postsData ?? []

  // ── Overview counts ─────────────────────────────────────────────────────────
  const total_published = allPosts.filter(p => p.status === 'published').length
  const total_scheduled = allPosts.filter(p => p.status === 'scheduled').length
  const total_failed    = allPosts.filter(p => p.status === 'failed').length
  const total_drafts    = allPosts.filter(p => p.status === 'draft').length

  // ── This month vs last month ─────────────────────────────────────────────────
  const now = new Date()
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const lastMonthEnd   = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999)

  const publishedPosts = allPosts.filter(p => p.status === 'published')

  const published_this_month = publishedPosts.filter(p => {
    const d = new Date(p.published_at ?? p.created_at)
    return d >= thisMonthStart
  }).length

  const published_last_month = publishedPosts.filter(p => {
    const d = new Date(p.published_at ?? p.created_at)
    return d >= lastMonthStart && d <= lastMonthEnd
  }).length

  // ── By platform (all published posts) ───────────────────────────────────────
  const platformMap: Record<string, number> = {}
  for (const post of publishedPosts) {
    const platforms: string[] = Array.isArray(post.platforms) ? post.platforms : []
    for (const p of platforms) {
      platformMap[p] = (platformMap[p] || 0) + 1
    }
  }
  const by_platform = Object.entries(platformMap)
    .sort((a, b) => b[1] - a[1])
    .map(([platform, count]) => ({ platform, count }))

  // ── By day of week and hour (last 90 days) ───────────────────────────────────
  const ninetyDaysAgo = new Date(now)
  ninetyDaysAgo.setDate(now.getDate() - 90)

  const recentPublished = publishedPosts.filter(p => {
    const d = new Date(p.published_at ?? p.created_at)
    return d >= ninetyDaysAgo
  })

  const dayMap: number[] = Array.from({ length: 7 }, () => 0)
  const hourMap: number[] = Array.from({ length: 24 }, () => 0)

  for (const post of recentPublished) {
    const d = new Date(post.published_at ?? post.created_at)
    dayMap[d.getDay()]++
    hourMap[d.getHours()]++
  }

  const by_day_of_week = Array.from({ length: 7 }, (_, i) => ({
    day: i,
    label: DAY_LABELS[i],
    count: dayMap[i],
  }))

  const by_hour = Array.from({ length: 24 }, (_, i) => ({
    hour: i,
    count: hourMap[i],
  }))

  // ── Recent posts (last 10 published) ─────────────────────────────────────────
  // Engagement lives in two places: bluesky_stats/mastodon_stats (populated only
  // when the user clicks "Sync" here) and analytics (auto-populated 1h/24h after
  // publish by the fetchPostAnalytics Inngest job). Prefer the manual sync when
  // it exists — it's fetched on demand, so it's usually the freshest — and fall
  // back to the automatic snapshot so a post still shows real numbers even if
  // nobody ever clicked Sync.
  const recent_posts = publishedPosts.slice(0, 10).map(p => {
    const autoBsky  = p.analytics?.bluesky
    const autoMasto = p.analytics?.mastodon
    const bluesky_stats = p.bluesky_stats ?? (autoBsky
      ? { likes: autoBsky.likes ?? 0, reposts: autoBsky.reposts ?? 0, replies: autoBsky.replies ?? 0, fetched_at: p.analytics?.fetched_at_24h ?? p.analytics?.fetched_at_1h ?? null }
      : null)
    const mastodon_stats = p.mastodon_stats ?? (autoMasto
      ? { favourites_count: autoMasto.likes ?? 0, reblogs_count: autoMasto.reposts ?? 0, replies_count: autoMasto.replies ?? 0, fetched_at: p.analytics?.fetched_at_24h ?? p.analytics?.fetched_at_1h ?? null }
      : null)
    return {
      id:              p.id,
      content:         p.content ?? '',
      content_preview: (p.content ?? '').slice(0, 80),
      platforms:       Array.isArray(p.platforms) ? p.platforms : [],
      published_at:    p.published_at ?? p.created_at,
      status:          p.status,
      bluesky_stats,
      mastodon_stats,
    }
  })

  // ── Streaks ──────────────────────────────────────────────────────────────────
  const publishedDaySet = new Set<string>()
  for (const post of publishedPosts) {
    const d = new Date(post.published_at ?? post.created_at)
    d.setHours(0, 0, 0, 0)
    publishedDaySet.add(d.toISOString().slice(0, 10))
  }

  const todayMidnight = new Date(now)
  todayMidnight.setHours(0, 0, 0, 0)

  let current_streak = 0
  let longest_streak = 0
  let tempStreak     = 0
  let currentDone    = false

  for (let i = 0; i < 365; i++) {
    const d = new Date(todayMidnight)
    d.setDate(todayMidnight.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    const hasPost = publishedDaySet.has(key)

    if (hasPost) {
      tempStreak++
      if (tempStreak > longest_streak) longest_streak = tempStreak
      if (!currentDone) current_streak = tempStreak
    } else {
      if (!currentDone) currentDone = true
      tempStreak = 0
    }
  }

  // ── Avg posts per week (last 8 weeks) ────────────────────────────────────────
  const eightWeeksAgo = new Date(now)
  eightWeeksAgo.setDate(now.getDate() - 56)

  const recentEight = publishedPosts.filter(p => {
    const d = new Date(p.published_at ?? p.created_at)
    return d >= eightWeeksAgo
  }).length

  const avg_posts_per_week = Math.round((recentEight / 8) * 10) / 10

  // ── Last 30 days ─────────────────────────────────────────────────────────────
  const last30 = Array.from({ length: 30 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (29 - i))
    return d.toISOString().slice(0, 10)
  })

  const countsByDate = publishedPosts.reduce((acc, p) => {
    const date = (p.published_at ?? p.created_at).slice(0, 10)
    acc[date] = (acc[date] ?? 0) + 1
    return acc
  }, {} as Record<string, number>)

  const last_30_days = last30.map(date => ({ date, count: countsByDate[date] ?? 0 }))

  // ── Period totals ─────────────────────────────────────────────────────────────
  const period_totals = {
    total_all_time: total_published,
    this_month:     published_this_month,
    last_month:     published_last_month,
  }

  return NextResponse.json({
    total_published,
    total_scheduled,
    total_failed,
    total_drafts,
    published_this_month,
    published_last_month,
    by_platform,
    by_day_of_week,
    by_hour,
    recent_posts,
    current_streak,
    longest_streak,
    avg_posts_per_week,
    last_30_days,
    period_totals,
  })
}
