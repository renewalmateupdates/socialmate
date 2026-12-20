// The /milestones share card, with the same live numbers as the page.
import { shareCard } from '@/lib/og/milestone-card'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { fetchMilestoneStats, staticFacts } from '@/lib/milestones'

// Same hourly rebuild as the page: the stats read every auth user.
export const revalidate = 3600

const fmt = (n: number) => n.toLocaleString('en-US')

export async function GET() {
  const facts = staticFacts()
  let people: string | null = null
  let publishers: string | null = null
  try {
    const s = await fetchMilestoneStats(getSupabaseAdmin())
    people = fmt(s.outsideAccounts)
    publishers = fmt(s.outsidePublishers)
  } catch (e) {
    // A failed read draws the facts that need no database, never a zero.
    console.warn('[milestones card] stats read failed:', e instanceof Error ? e.message : e)
  }
  const tiles = [
    { value: fmt(facts.prsShipped), label: 'pull requests merged' },
    people ? { value: people, label: 'people signed up' } : { value: String(facts.livePlatforms), label: 'platforms live' },
    publishers ? { value: publishers, label: 'people publishing' } : { value: fmt(facts.daysSinceLaunch), label: 'days since launch' },
  ]
  return shareCard({
    kicker: 'Milestone',
    title: '1,000 pull requests',
    tiles,
    footer: `Built solo and in public, ${fmt(facts.daysSinceLaunch)} days since launch`,
    cacheSeconds: 3600,
  })
}
