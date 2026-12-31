import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Shield's site answered "Payment required, deployment disabled" on Dec 30 and 31, 2026, so nothing here is
// quoted from it. If it comes back, read its price and what it does before adding them.
export default function VsShieldAppPage() {
  return (
    <VsComparison
      competitor="Shield App"
      checked="We couldn't open shieldapp.ai on Dec 31, 2026, so we don't quote its price."
      intro="Shield is known for LinkedIn analytics. Its site was offline when we checked. SocialMate schedules LinkedIn posts for free, and it doesn't replace LinkedIn analytics."
      them={{ title: 'LinkedIn analytics', points: [
        '✅ Known for post and profile statistics on LinkedIn',
        '❌ Its site was offline when we checked',
        '❌ Known for analytics, not for scheduling',
      ] }}
      us={{ title: 'LinkedIn scheduling, free', points: SM_POINTS }}
      rows={[
        { feature: 'Site on Dec 31, 2026', them: 'Offline', us: '✅ Up' },
        { feature: 'What it is for', them: 'LinkedIn analytics', us: 'Scheduling and publishing' },
        { feature: 'LinkedIn scheduling', them: 'Not what it is known for', us: '✅ Free, personal profiles' },
        { feature: 'LinkedIn analytics', them: 'Its main feature', us: '❌ Not yet' },
      ]}
      theyWin={[
        'You need detailed LinkedIn statistics, and its site is back when you read this.',
      ]}
      weWin={[
        { title: 'You need to schedule', desc: 'LinkedIn personal profiles are on the free plan.' },
        { title: 'You post elsewhere too', desc: `The free plan covers 7 platforms and ${SM.freePosts} posts a month.` },
      ]}
      faq={[
        { q: 'Is Shield App still running?', a: "We can't say. Its site didn't open on December 31, 2026. Check shieldapp.ai yourself before you decide." },
        { q: 'Does SocialMate replace Shield?', a: "Not for LinkedIn analytics. LinkedIn shows basic numbers for your own posts, and SocialMate handles the scheduling." },
        { q: 'Can SocialMate post to a LinkedIn company page?', a: 'No, personal profiles only.' },
      ]}
      closing={{ title: 'Schedule LinkedIn for free', body: `${SM.freePosts} posts a month on 7 platforms, with no card.` }}
    />
  )
}
