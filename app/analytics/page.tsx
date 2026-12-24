'use client'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Lock, RefreshCw } from 'lucide-react'
import Sidebar from '@/components/Sidebar'
import ClientReportButton from '@/components/ClientReportButton'
import PlatformIcon, { hasPlatformIcon } from '@/components/landing/PlatformIcon'
import { PlatformBars, PostsChart, WhenChart } from '@/components/analytics/Charts'
import { useI18n } from '@/contexts/I18nContext'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { ANALYTICS_RANGES, type AnalyticsRange, type AnalyticsStats } from '@/lib/analytics-stats'
import { engagementLine } from '@/lib/client-report'
import { PLAN_ANALYTICS_DAYS } from '@/lib/plan'
import { platformDisplayName as platformName } from '@/lib/connected-platforms'
import { realWorkspaceId } from '@/lib/team-workspaces'

type Stats = AnalyticsStats & { history_days: number }

const RANGE_NAME: Record<AnalyticsRange, string> = { 7: '7 days', 30: '30 days', 90: '90 days', 180: '6 months' }
const STALE_MS = 6 * 60 * 60 * 1000

const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

function ago(iso: string): string {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000))
  return mins < 1 ? 'just now' : mins < 60 ? `${mins} min ago` : mins < 1440 ? `${Math.floor(mins / 60)} h ago` : dayOf(iso)
}

function Card({ title, note, action, children }: { title: string; note?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-surface border border-theme rounded-2xl p-4 md:p-5">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold">{title}</h2>
          {note && <p className="text-xs text-app-muted mt-0.5 leading-relaxed">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Tile({ label, value, note }: { label: string; value: number | string | null; note: string }) {
  return (
    <div className="bg-surface border border-theme rounded-2xl p-4">
      <p className="text-xs font-semibold text-app-muted">{label}</p>
      {value === null
        ? <div className="h-8 w-16 mt-1 rounded-lg bg-app-raised animate-pulse" />
        : <p className="text-2xl font-extrabold tracking-tight mt-1 tabular-nums">{typeof value === 'number' ? value.toLocaleString('en-US') : value}</p>}
      <p className="text-xs text-app-faint mt-1">{note}</p>
    </div>
  )
}

export default function Analytics() {
  const router = useRouter()
  const { t } = useI18n()
  const { activeWorkspace } = useWorkspace()
  const workspaceId = realWorkspaceId(activeWorkspace?.id)
  const [range, setRange] = useState<AnalyticsRange>(30)
  const [stats, setStats] = useState<Stats | null>(null)
  const [streak, setStreak] = useState<{ current_streak: number; longest_streak: number } | null>(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [asked, setAsked] = useState<AnalyticsRange | null>(null)

  const read = useCallback(async (refresh: boolean): Promise<Stats | null> => {
    const q = new URLSearchParams({ range: String(range), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' })
    if (workspaceId) q.set('workspace', workspaceId)
    if (refresh) q.set('refresh', '1')
    const res = await fetch(`/api/analytics/stats?${q}`)
    if (res.status === 401) { router.push('/login?redirect=/analytics'); return null }
    const data = await res.json().catch(() => null)
    if (!res.ok || !data) throw new Error(data?.error ?? 'Could not load your analytics. Try again.')
    return data
  }, [range, workspaceId, router])

  // The saved numbers first, then a check with Bluesky and Mastodon when the
  // last one is over 6 hours old, so nobody has to press Sync.
  useEffect(() => {
    let gone = false
    void (async () => {
      try {
        const saved = await read(false)
        if (gone || !saved) return
        setError(''); setStats(saved)
        const checked = saved.engagement.checked_at
        const readable = saved.by_platform.some(p => p.platform === 'bluesky' || p.platform === 'mastodon')
        if (!readable || (checked && Date.now() - Date.parse(checked) < STALE_MS)) return
        setChecking(true)
        const fresh = await read(true)
        if (!gone && fresh) setStats(fresh)
      } catch (e) {
        if (!gone) setError((e as Error).message)
      } finally {
        if (!gone) setChecking(false)
      }
    })()
    return () => { gone = true }
  }, [read])

  useEffect(() => {
    fetch('/api/streak').then(r => (r.ok ? r.json() : null)).then(s => { if (s) setStreak(s) }).catch(() => {})
  }, [])

  const checkNow = async () => {
    setChecking(true)
    try { const fresh = await read(true); if (fresh) setStats(fresh) } catch (e) { setError((e as Error).message) } finally { setChecking(false) }
  }

  const history = stats?.history_days ?? 30
  const pick = (r: AnalyticsRange) => {
    if (r > history) { setAsked(r); return }
    setAsked(null)
    setRange(r)
  }
  const measured = stats && stats.engagement.posts > 0
  const inRange = RANGE_NAME[stats?.range ?? range]

  return (
    <div className="min-h-dvh bg-theme flex">
      <Sidebar />
      <main className="md:ml-56 flex-1 min-w-0 p-4 md:p-8">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pl-12 md:pl-0 min-h-[44px]">
            <h1 className="text-2xl font-extrabold tracking-tight">{t('app_analytics.title')}</h1>
            <Link href="/analytics/dna" className="text-xs font-bold text-app-muted hover:text-theme min-h-[44px] inline-flex items-center">{t('app_analytics.content_dna')} →</Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-surface border border-theme rounded-xl p-1 max-w-full overflow-x-auto" role="group" aria-label="How far back">
              {ANALYTICS_RANGES.map(r => (
                <button key={r} type="button" onClick={() => pick(r)} aria-pressed={range === r}
                  className={`min-h-[44px] md:min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${range === r ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-app-muted hover:text-theme'}`}>
                  {r > history && <Lock size={12} strokeWidth={2} aria-label="On a paid plan" />}{RANGE_NAME[r]}
                </button>
              ))}
            </div>
            <ClientReportButton />
          </div>

          {asked && (
            <div className="bg-surface border border-theme rounded-2xl px-4 py-3 text-sm flex flex-wrap items-center gap-x-4 gap-y-1" role="status">
              <span>Free looks back {PLAN_ANALYTICS_DAYS.free} days. Pro looks back {PLAN_ANALYTICS_DAYS.pro} days, and Agency 6 months.</span>
              <Link href="/settings?tab=Plan" className="font-bold underline underline-offset-4 min-h-[44px] inline-flex items-center">See plans</Link>
            </div>
          )}
          {error && <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-400 bg-surface border border-theme rounded-2xl px-4 py-3">{error}</p>}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Tile label={t('app_analytics.posts_published')} value={stats ? stats.total : null} note={stats?.failed ? `${stats.failed} failed, last ${inRange}` : `last ${inRange}`} />
            <Tile label="This month" value={stats ? stats.this_month : null} note={stats ? `${stats.same_days_last_month} by this day last month` : ' '} />
            <Tile label="Posts a week" value={stats ? stats.per_week : null} note="over the last 8 weeks" />
            <Tile label="Posting streak" value={streak ? `${streak.current_streak} day${streak.current_streak === 1 ? '' : 's'}` : stats ? '0 days' : null} note={streak ? `longest ${streak.longest_streak}` : ' '} />
          </div>

          {stats && stats.total === 0 ? (
            <section className="bg-surface border border-theme rounded-2xl px-4 py-12 text-center">
              <p className="text-sm font-bold">Nothing went out in the last {inRange}.</p>
              <p className="text-sm text-app-muted mt-1 mb-4">Post something and its numbers show up here.</p>
              <Link href="/compose" className="inline-flex items-center min-h-[44px] px-5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-bold">Write a post</Link>
            </section>
          ) : (
            <>
              <Card title={`Posts, last ${inRange}`}>
                {stats ? <PostsChart key={stats.range} days={stats.days} /> : <div className="h-48 rounded-xl bg-app-raised animate-pulse" />}
              </Card>

              <Card title="Likes, reposts and replies"
                note={measured
                  ? `From ${stats.engagement.posts} of your posts on Bluesky and Mastodon. We can’t read these from the other platforms yet.`
                  : 'These come from Bluesky and Mastodon. We can’t read them from the other platforms yet, so open the post there to see them.'}
                action={measured && (
                  <button type="button" onClick={checkNow} disabled={checking} className="flex-shrink-0 min-h-[44px] md:min-h-[36px] px-3 rounded-xl border border-theme text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60">
                    <RefreshCw size={13} strokeWidth={2} className={checking ? 'animate-spin' : ''} />{checking ? 'Checking' : 'Check again'}
                  </button>
                )}>
                {measured && (
                  <>
                    <dl className="grid grid-cols-3 gap-3">
                      {([['Likes', stats.engagement.likes], ['Reposts', stats.engagement.reposts], ['Replies', stats.engagement.replies]] as const).map(([label, n]) => (
                        <div key={label}><dt className="text-xs text-app-muted">{label}</dt><dd className="text-2xl font-extrabold tracking-tight tabular-nums">{n.toLocaleString('en-US')}</dd></div>
                      ))}
                    </dl>
                    {stats.engagement.checked_at && <p className="text-xs text-app-faint mt-2">Checked {ago(stats.engagement.checked_at)}</p>}
                  </>
                )}
              </Card>

              <div className="grid md:grid-cols-2 gap-4">
                <Card title={t('app_analytics.platform_breakdown')} note={`Posts sent, last ${inRange}`}>
                  {stats ? (
                    <PlatformBars rows={stats.by_platform} name={id => (
                      <>{hasPlatformIcon(id) && <PlatformIcon name={id} size={14} />}<span className="truncate">{platformName(id)}</span></>
                    )} />
                  ) : <div className="h-32 rounded-xl bg-app-raised animate-pulse" />}
                </Card>
                <Card title="When your posts go out" note="In your time zone. The stronger the color, the more posts.">
                  {stats ? <WhenChart grid={stats.grid} /> : <div className="h-32 rounded-xl bg-app-raised animate-pulse" />}
                </Card>
              </div>

              {stats && (
                <Card title={measured ? 'Your best posts' : 'Your latest posts'} note={measured ? `Most likes, reposts and replies, last ${inRange}` : undefined}>
                  <ul className="divide-y divide-[var(--border)] -mb-2">
                    {stats.posts.map(p => (
                      <li key={p.id} className="py-2.5">
                        <p className="text-sm truncate">{p.text || <span className="text-app-faint">No text</span>}</p>
                        <p className="text-xs text-app-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>{dayOf(p.at)}</span>
                          <span className="inline-flex items-center gap-1.5">{p.platforms.map(id => hasPlatformIcon(id) && <span key={id} title={platformName(id)}><PlatformIcon name={id} size={13} /><span className="sr-only">{platformName(id)}</span></span>)}</span>
                          {p.engagement && <span className="tabular-nums">{engagementLine(p.engagement)}</span>}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
