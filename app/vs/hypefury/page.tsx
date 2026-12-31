import VsComparison from '@/components/vs/VsComparison'
import { PLANS } from '@/lib/site-facts'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Hypefury facts read on hypefury.com/features-pricing, Dec 31, 2026. Re-check before changing a number.
export default function VsHypefuryPage() {
  return (
    <VsComparison
      competitor="Hypefury"
      checked="Hypefury facts checked against hypefury.com on Dec 31, 2026."
      intro={`Hypefury writes and automates posts for people growing on X, Instagram and LinkedIn. SocialMate is a scheduler with a free plan, and Pro is $${SM.proPrice} a month in total.`}
      them={{ title: 'AI posts and automatic DMs', points: [
        '✅ Instagram, Facebook, Threads, LinkedIn, TikTok, Bluesky and X',
        '✅ Auto DMs, and it can retweet your posts',
        '✅ AI writes posts and makes reels',
        '❌ No free plan, only a 7-day trial',
        '❌ $6 a month is for one platform, and all 7 cost $19',
        '❌ X bills you separately for what you post there',
      ] }}
      us={{ title: 'A scheduler with a free plan', points: SM_POINTS }}
      rows={[
        { feature: 'One platform', them: '$6/mo on Flexible ($60 a year)', us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: 'Three platforms', them: '$18/mo on Flexible', us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: 'Every platform', them: '$19/mo on Creator (7 platforms)', us: `$${SM.proPrice}/mo on Pro (${SM.livePlatforms.length} platforms)` },
        { feature: 'Free plan', them: '7-day trial', us: `✅ ${SM.freePosts} posts a month` },
        { feature: 'Posting to X', them: 'Through your own X developer app, billed to you by X', us: `✅ ${PLANS.pro.xPostsPerMonth} X posts a month on Pro` },
        { feature: 'Team', them: 'Up to 2 managers on Pro, $39/mo', us: `${SM.freeSeats} seats free, ${SM.proSeats} on Pro` },
        { feature: 'AI', them: '20 AI posts a month on Flexible, 300 on Creator', us: `${SM.freeCredits} credits a month free, ${SM.proCredits} on Pro` },
        { feature: 'Evergreen recycling', them: '✅ X, Bluesky and LinkedIn', us: '✅ Free' },
        { feature: 'Auto DMs and auto-retweet', them: '✅', us: '❌' },
        { feature: 'Discord, Telegram, Mastodon, YouTube', them: 'Not listed', us: '✅ Free' },
        { feature: 'Instagram, Facebook, Threads', them: '✅', us: '❌' },
      ]}
      theyWin={[
        'You want automatic DMs on Instagram or X.',
        'You post to Instagram, Facebook or Threads.',
        'You want AI to write and queue posts for you every day.',
      ]}
      weWin={[
        { title: 'You want to start free', desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: 'You want one bill', desc: `Pro is $${SM.proPrice} a month and includes ${PLANS.pro.xPostsPerMonth} X posts.` },
        { title: 'You run a community or a channel', desc: 'Discord, Telegram and YouTube are on the free plan.' },
      ]}
      faq={[
        { q: 'How much does Hypefury cost?', a: 'Flexible is $6 a month for each platform, Creator is $19 with all 7 platforms, and Pro is $39. Paying yearly gives 12 months for the price of 10. X charges you separately for what you post there.' },
        { q: 'Does Hypefury have a free plan?', a: 'No. Its site lists a 7-day free trial, with no card needed.' },
        { q: 'Does SocialMate have auto-retweet or auto DMs?', a: 'No. Hypefury does, so it is the better pick for those.' },
        { q: 'Can SocialMate post threads on X?', a: 'Yes, on Pro and Agency, or with an X Booster pack. A thread posts right away; it can\'t be scheduled for later.' },
      ]}
      closing={{ title: 'Posting to more than X?', body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms, with no card.` }}
    />
  )
}
