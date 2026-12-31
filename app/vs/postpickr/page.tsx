import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// PostPickr facts read on postpickr.com/pricing.md and /piani, Dec 31, 2026. Re-check before changing a number.
export default function VsPostPickrPage() {
  return (
    <VsComparison
      competitor="PostPickr"
      checked="PostPickr facts checked against postpickr.com on Dec 31, 2026."
      intro={`PostPickr is an Italian tool for people who manage several clients. SocialMate costs less for one person and has a bigger free plan.`}
      them={{ title: 'Projects and clients, in Italian', points: [
        '✅ 12 social channels and 3 projects on the first paid plan',
        '✅ 30-day trial with no card, then a small free plan',
        '✅ Post approvals on every paid plan',
        '❌ Starts at €19 a month before VAT',
        "❌ AI, analytics, bulk scheduling and video upload aren't on its free plan",
      ] }}
      us={{ title: 'A bigger free plan', points: SM_POINTS }}
      rows={[
        { feature: 'Cheapest paid plan', them: 'Professional €19/mo (€15.20 billed yearly), before VAT', us: `Pro $${SM.proPrice}/mo` },
        { feature: 'Next plan up', them: 'Business €49/mo', us: `Agency $${SM.agencyPrice}/mo` },
        { feature: 'Free plan', them: '3 channels, 30 scheduled posts', us: `${SM.freePosts} posts a month on 7 platforms` },
        { feature: 'People', them: 'You and 1 more on Professional', us: `${SM.freeSeats} free, ${SM.proSeats} on Pro` },
        { feature: 'Bulk scheduling', them: 'Paid plans', us: '✅ Free' },
        { feature: 'AI', them: '500 credits a month on Professional, none on free', us: `${SM.freeCredits} credits a month free, ${SM.proCredits} on Pro` },
        { feature: 'Telegram', them: '✅', us: '✅ Free' },
        { feature: 'Discord, Bluesky, Mastodon', them: 'Not listed', us: '✅ Free' },
        { feature: 'Instagram and Facebook', them: '✅', us: '❌' },
      ]}
      theyWin={[
        'You post to Instagram or Facebook.',
        'You want the app and the support in Italian.',
        'You manage many client projects and need reports for each.',
      ]}
      weWin={[
        { title: 'You work alone', desc: `Pro is $${SM.proPrice} a month, less than half of PostPickr's first paid plan.` },
        { title: 'You want to stay on free', desc: 'Bulk scheduling, AI and video posts are on our free plan.' },
        { title: 'You run a community', desc: 'Discord and Telegram are both on the free plan.' },
      ]}
      faq={[
        { q: 'How much does PostPickr cost?', a: 'Professional is €19 a month, Business €49, Advanced €99 and Agency €159, before VAT. Paying yearly takes 20% off.' },
        { q: 'Does PostPickr have a free plan?', a: 'Yes. After the 30-day trial you can stay on a basic plan with 3 channels and 30 scheduled posts.' },
        { q: 'Does SocialMate post to Instagram?', a: 'No, not yet. PostPickr does.' },
      ]}
      closing={{ title: 'Posting on your own?', body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms, with no card.` }}
    />
  )
}
