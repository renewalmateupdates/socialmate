import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Social Champ facts read on socialchamp.com and its pricing page, Dec 31, 2026, at the regular
// prices (a holiday sale was on). Until then this page said it had no Bluesky or Telegram.
export default function VsSocialChampPage() {
  return (
    <VsComparison
      competitor="Social Champ"
      checked="Social Champ facts checked against socialchamp.com on Dec 31, 2026."
      intro="Social Champ posts to 12 networks and suits teams that need approvals and reports. SocialMate posts to 8, costs less for one person, and adds Discord and video tools."
      them={{
        title: 'Built for teams and agencies',
        points: [
          '✅ Posts to 12 networks, including Instagram, Bluesky, Mastodon and Telegram',
          '✅ Free plan and a free trial',
          '✅ Approvals, client management and reports on higher plans',
          '❌ Discord is in the inbox, not in the list of networks it posts to',
          '❌ X is an add-on at $25 a month for each profile, on a paid plan',
        ],
      }}
      us={{ title: 'One low price for creators', points: SM_POINTS }}
      rows={[
        { feature: 'Free plan',                  them: '✅',                                         us: `✅ ${SM.freePosts} posts a month` },
        { feature: 'Standard paid plan',         them: '$29/mo for 6 accounts',                     us: `$${SM.proPrice}/mo, ${SM.proAccounts} accounts per platform` },
        { feature: 'One account',                them: '$5/mo on Starter, pay per account',         us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: 'Free plan accounts',         them: '3 accounts, 15 scheduled posts on each',    us: `1 per platform, ${SM.freePosts} posts a month` },
        { feature: 'Networks',                   them: '12',                                        us: String(SM.livePlatforms.length) },
        { feature: 'Bluesky, Mastodon, Telegram', them: '✅',                                        us: '✅ Free' },
        { feature: 'Posting to Discord',         them: 'Not listed',                                us: '✅ Free' },
        { feature: 'Instagram, Facebook, Threads, Pinterest', them: '✅',                            us: '❌' },
        { feature: 'X',                          them: 'Add-on: $25/mo for each X profile',         us: `Pro, $${SM.proPrice}/mo in total` },
        { feature: 'Clip maker with captions',   them: 'Not listed',                                us: '✅ Free' },
      ]}
      theyWin={[
        'You post to Instagram, Facebook, Threads or Pinterest.',
        'You run client accounts and need approvals, reports and WhatsApp in one inbox.',
      ]}
      weWin={[
        { title: 'Lower price for one person', desc: `Pro is $${SM.proPrice} a month for up to ${SM.proAccounts} accounts on each platform.` },
        { title: 'Discord posting', desc: 'Schedule announcements to your server\'s channels on the free plan.' },
        { title: 'Video tools included', desc: 'Find clips in a long recording, add captions, and post to TikTok and YouTube Shorts.' },
      ]}
      faq={[
        { q: 'Does Social Champ support Bluesky and Telegram?', a: 'Yes. Its site lists both, along with Mastodon. SocialMate posts to all three on the free plan.' },
        { q: 'Does Social Champ post to Discord?', a: 'Its site says you can answer Discord messages in its inbox. Discord is not in the list of networks it publishes to. SocialMate posts to Discord channels.' },
        { q: 'How much does Social Champ cost?', a: 'On Dec 31, 2026 its regular prices were $29 a month for Standard with 6 accounts, $59 for Professional with 12 and $149 for Agency with 30, or from $5 a month for each account. It also has a free plan.' },
      ]}
      closing={{ title: 'Posting on your own?', body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms, with no card.` }}
    />
  )
}
