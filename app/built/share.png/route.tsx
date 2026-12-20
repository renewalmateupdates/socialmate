// The /built share card. Its numbers come from lib/built-prs.json, so it is
// rebuilt with each deploy and once a day for the day count.
import { shareCard } from '@/lib/og/milestone-card'
import { BUILT, LAUNCH_DATE, daysSince } from '@/lib/milestones'

export const revalidate = 86400

export async function GET() {
  const days = Math.max(1, daysSince(LAUNCH_DATE))
  return shareCard({
    kicker: 'Built in public',
    title: 'Everything we built',
    tiles: [
      { value: BUILT.length.toLocaleString('en-US'), label: 'merged pull requests' },
      { value: (BUILT.length / (days / 7)).toFixed(1), label: 'a week, on average' },
      { value: days.toLocaleString('en-US'), label: 'days since launch' },
    ],
    footer: 'Every change, linked to its public pull request',
    cacheSeconds: 86400,
  })
}
