import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Fedica facts read on fedica.com/pricing, Dec 31, 2026. Until then this page called it an
// X-only tool with no free plan. Re-check before changing a number.
export default function VsFedicaPage() {
  return (
    <VsComparison
      competitor="Fedica"
      checked="Fedica facts checked against fedica.com/pricing on Dec 31, 2026."
      intro="Fedica grew out of X analytics and now posts to 15 networks. SocialMate posts to 8, with more room on its free plan, writing tools and video tools."
      them={{
        title: 'Strong audience analytics',
        points: [
          '✅ Posts to Bluesky, Mastodon, Telegram, Threads, Instagram, Pinterest and more',
          '✅ Free plan with 12 accounts, one per platform',
          '✅ Follower tracking, demographics and sentiment on paid plans',
          '❌ Free plan holds up to 10 scheduled posts at a time',
          '❌ Doesn\'t list Discord',
        ],
      }}
      us={{ title: 'Scheduling with writing and video tools', points: SM_POINTS }}
      rows={[
        { feature: 'Free plan',                  them: '12 accounts, 10 scheduled posts at a time', us: `${SM.freePosts} posts a month, 1 account per platform` },
        { feature: 'Cheapest paid plan',         them: '$15/mo ($10 billed yearly)',                us: `$${SM.proPrice}/mo ($${SM.proAnnual}/yr)` },
        { feature: 'Networks',                   them: '15',                                        us: String(SM.livePlatforms.length) },
        { feature: 'Discord',                    them: 'Not listed',                                us: '✅ Free' },
        { feature: 'Bluesky, Mastodon, Telegram', them: '✅',                                        us: '✅ Free' },
        { feature: 'Instagram, Threads, Pinterest', them: '✅',                                      us: '❌' },
        { feature: 'Follower analytics',         them: '✅ Paid plans',                              us: 'Likes and replies from Bluesky and Mastodon' },
        { feature: 'Clip maker with captions',   them: 'Not listed',                                us: '✅ Free' },
      ]}
      theyWin={[
        'You want to know who follows you on X, where they are and when they are online.',
        'You need Instagram, Threads, Pinterest, Tumblr or Pixelfed.',
      ]}
      weWin={[
        { title: 'A bigger free queue', desc: `Schedule up to ${SM.freePosts} posts a month for free, up to two weeks ahead.` },
        { title: 'Discord too', desc: 'Post to your server\'s channels from the same box as everything else.' },
        { title: 'Video tools included', desc: 'Find clips in a long recording, add captions, and post to TikTok and YouTube Shorts.' },
      ]}
      faq={[
        { q: 'Is Fedica only for X?', a: 'No. It started as an X analytics tool called Tweepsmap, and now lists 15 networks, including Bluesky, Mastodon, Telegram, Threads, Instagram and LinkedIn.' },
        { q: 'Does Fedica have a free plan?', a: 'Yes. It covers 12 accounts, one per platform, with up to 10 scheduled posts waiting at a time. Paid plans start at $15 a month, or $10 billed yearly.' },
        { q: 'Does SocialMate have follower analytics for X?', a: 'No. SocialMate does not read numbers from X. If that is what you need, Fedica is the better pick.' },
      ]}
      closing={{ title: 'Need more than 10 posts waiting?', body: `SocialMate's free plan covers ${SM.freePosts} posts a month on 7 platforms, with no card.` }}
    />
  )
}
