import Tomo from '@/components/Tomo'
import { Metadata } from 'next'
import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { fetchMilestoneStats, staticFacts, TIMELINE, type MilestoneStats } from '@/lib/milestones'

// Rebuilt at most once an hour, on a visit: the stats read every auth user and
// three counts, so it must never run per request.
export const revalidate = 3600

const TITLE = '1,000 pull requests: SocialMate by the numbers'
const DESCRIPTION = 'Live numbers and the timeline behind SocialMate, a free social media scheduler built solo and in public: platforms, posts published, people, and every milestone since launch.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, url: 'https://socialmate.studio/milestones', images: [{ url: '/milestones/share.png', width: 1200, height: 630, alt: 'SocialMate: 1,000 pull requests, with live numbers' }] },
  twitter: { card: 'summary_large_image', creator: '@socialmatehq', images: ['/milestones/share.png'] },
  alternates: { canonical: 'https://socialmate.studio/milestones' },
}

function fmt(n: number) { return n.toLocaleString('en-US') }

function longDate(iso: string) {
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

async function loadStats(): Promise<MilestoneStats | null> {
  try {
    return await fetchMilestoneStats(getSupabaseAdmin())
  } catch (e) {
    // A failed read shows the facts that need no database, never a zero.
    console.warn('[milestones] stats read failed:', e instanceof Error ? e.message : e)
    return null
  }
}

export default async function MilestonesPage() {
  const stats = await loadStats()
  const facts = staticFacts()

  const tiles: { value: string; label: string; note?: string }[] = [
    { value: fmt(facts.prsShipped), label: 'pull requests merged', note: 'every one public on GitHub' },
    { value: fmt(facts.daysSinceLaunch), label: 'days since launch', note: 'March 26, 2026' },
    { value: String(facts.livePlatforms), label: 'platforms live', note: `${facts.freePlatforms} of them on the free plan` },
    { value: `${facts.aiTools}`, label: 'AI tools' },
  ]
  if (stats) {
    tiles.push(
      { value: fmt(stats.outsideAccounts), label: 'people signed up', note: 'not counting our own accounts' },
      { value: fmt(stats.outsideConnectedAccounts), label: 'social accounts connected', note: 'by people outside the team' },
      { value: fmt(stats.allPostsPublished), label: 'posts published', note: 'everything SocialMate has sent, our own channels included' },
      { value: fmt(stats.outsidePublishers), label: 'people who published', note: 'outside the team' },
    )
  }

  const timeline = [...TIMELINE].reverse()

  return (
    <PublicLayout>
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-16 pb-24">
        <Tomo name="desk-celebrating" size={140} className="mb-4 -ml-2" alt="Tomo, the SocialMate fox, celebrating at a gaming desk" />
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-500 mb-3">Milestone</p>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-gray-900 dark:text-white mb-4">
          1,000 pull requests
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mb-10 leading-relaxed">
          SocialMate is a free social media scheduler, built by one person, nights and weekends, in public.
          These are the real numbers behind it, read from the live database.
        </p>

        <section aria-label="Numbers" className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          {tiles.map(t => (
            <div key={t.label} className="rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.03] p-4">
              <p className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tabular-nums">{t.value}</p>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mt-1">{t.label}</p>
              {t.note && <p className="text-xs text-gray-500 dark:text-gray-500 mt-1 leading-snug">{t.note}</p>}
            </div>
          ))}
        </section>
        <p className="text-xs text-gray-500 mb-14">
          {stats
            ? `Updated ${new Date(stats.asOf).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' })} ET. Refreshes hourly.`
            : 'Live counts are refreshing; check back in a few minutes.'}
        </p>

        <section aria-label="Timeline">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">How we got here</h2>
          <ol className="relative border-l border-gray-200 dark:border-white/10 ml-2">
            {timeline.map(m => (
              <li key={m.date + m.title} className="pl-6 pb-8 last:pb-0 relative">
                <span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-amber-500 ring-4 ring-white dark:ring-[#0a0a0a]" />
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-gray-500">{longDate(m.date)}</p>
                <p className="text-base font-semibold text-gray-900 dark:text-white mt-0.5">{m.title}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5 leading-relaxed">{m.detail}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-16 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-6 sm:p-8 text-center">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Every change, in the open</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-5 max-w-lg mx-auto">
            See every merged pull request by month, or start posting for free.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/built" className="min-h-[44px] inline-flex items-center justify-center px-6 rounded-xl border border-gray-300 dark:border-white/15 text-sm font-semibold text-gray-900 dark:text-white hover:border-amber-500 transition-colors">
              Browse every change →
            </Link>
            <Link href="/signup" className="min-h-[44px] inline-flex items-center justify-center px-6 rounded-xl bg-amber-500 text-black text-sm font-bold hover:opacity-90 transition-opacity">
              Start free
            </Link>
          </div>
        </section>
      </main>
    </PublicLayout>
  )
}
