import VsComparison from '@/components/vs/VsComparison'
import { PLANS } from '@/lib/site-facts'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// X Pro facts read on help.x.com (About X Premium, About X Pro), Dec 31, 2026. No price is quoted:
// X moved to a new set of plans in October and its page didn't show one for the plan with X Pro.
export default function VsTweetDeckPage() {
  return (
    <VsComparison
      competitor="TweetDeck"
      checked="TweetDeck (X Pro) facts checked against X's help center on Dec 31, 2026."
      intro="TweetDeck is now X Pro. X's help center lists it only under Premium+, its highest Premium tier. It is for watching X in columns, while SocialMate schedules to 8 platforms."
      them={{ title: 'Watching X in columns', points: [
        '✅ Several live timelines side by side',
        '✅ Advanced search',
        '✅ Contributors and admins on your account',
        '❌ Listed only under Premium+, not Basic or Premium',
        '❌ X only',
      ] }}
      us={{ title: 'Posting to 8 platforms', points: SM_POINTS }}
      rows={[
        { feature: 'How you get it', them: "X's Premium+ subscription", us: `Free, or $${SM.proPrice}/mo with X` },
        { feature: 'Platforms', them: 'X', us: `${SM.livePlatforms.length}` },
        { feature: 'Live columns and search on X', them: '✅', us: '❌' },
        { feature: 'Posting to X', them: '✅', us: `✅ ${PLANS.pro.xPostsPerMonth} X posts a month on Pro` },
        { feature: 'Bluesky, Mastodon, LinkedIn, TikTok, YouTube', them: '❌', us: '✅ Free' },
        { feature: 'Discord and Telegram', them: '❌', us: '✅ Free' },
      ]}
      theyWin={[
        'You watch X all day and want live columns.',
        'You already pay for Premium+.',
      ]}
      weWin={[
        { title: 'You post in more than one place', desc: `Write once and schedule to ${SM.livePlatforms.length} platforms. 7 of them are free.` },
        { title: 'You only used TweetDeck to schedule', desc: `Pro is $${SM.proPrice} a month with ${PLANS.pro.xPostsPerMonth} X posts. An X Booster pack adds X to the free plan.` },
        { title: 'You are moving to Bluesky or Mastodon', desc: 'Both are on the free plan.' },
      ]}
      faq={[
        { q: 'Does TweetDeck still exist?', a: 'It is called X Pro now. X lists it as a Premium+ feature.' },
        { q: 'How much is X Pro?', a: "It comes with X's top Premium tier. X changed its plans in late 2026, so see X's own page for the price in your country." },
        { q: 'Does SocialMate show live X timelines?', a: 'No. It schedules and publishes. For live columns, X Pro is the tool.' },
      ]}
      closing={{ title: 'Posting to more than X?', body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms. X needs Pro.` }}
    />
  )
}
