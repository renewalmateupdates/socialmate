import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Publer facts read on publer.com/plans, Dec 31, 2026. The prices for 3, 5 and 7 accounts come
// from the calculator on that page. Re-check before changing a number.
export default function VsPublerPage() {
  return (
    <VsComparison
      competitor="Publer"
      checked="Publer facts checked against publer.com/plans on Dec 31, 2026."
      intro={`Publer's $5 plan is the price for one social account. SocialMate's free plan covers one account on each of 7 platforms, and Pro is $${SM.proPrice} a month in total.`}
      them={{ title: 'Low entry price, billed per account', points: [
        '✅ Instagram, Facebook, Threads, Pinterest, Google Business and WordPress',
        '✅ No monthly post count on paid plans, with daily limits',
        '✅ Free plan with 3 accounts',
        '❌ $5 a month covers one account, and seven cost $28',
        '❌ Analytics, competitor analysis and post recycling need Business, from $10',
        "❌ Discord isn't on its list",
      ] }}
      us={{ title: 'One price for all your accounts', points: SM_POINTS }}
      rows={[
        { feature: 'One account', them: '$5/mo ($4 billed yearly)', us: '$0' },
        { feature: 'Three accounts', them: '$12/mo ($9.60 billed yearly)', us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: 'Seven accounts', them: '$28/mo ($22.40 billed yearly)', us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: 'Seven accounts with analytics, recycling and competitor tracking', them: 'Business: $49/mo ($39.20 billed yearly)', us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: 'Free plan', them: '3 accounts, 10 scheduled posts on each, no X', us: `1 account per platform, ${SM.freePosts} posts a month, no X` },
        { feature: 'People', them: '1, more cost extra', us: `${SM.freeSeats} free, ${SM.proSeats} on Pro` },
        { feature: 'Posts on the paid plan', them: 'No monthly count, daily limits apply', us: `${SM.proPosts} a month` },
        { feature: 'AI writing', them: 'Unlimited AI prompts on Business', us: `${SM.freeCredits} credits a month free, ${SM.proCredits} on Pro` },
        { feature: 'Competitor tracking', them: 'Business', us: '✅ Free (3 accounts)' },
        { feature: 'Evergreen recycling', them: 'Business', us: '✅ Free' },
        { feature: 'RSS', them: 'Professional and up', us: '✅ Free' },
        { feature: 'Discord', them: 'Not listed', us: '✅ Free' },
        { feature: 'Bluesky, Mastodon, Telegram', them: '✅', us: '✅ Free' },
        { feature: 'Instagram, Facebook, Threads, Pinterest', them: '✅', us: '❌' },
        { feature: 'Clip maker with captions', them: 'Not listed', us: '✅ Free' },
      ]}
      theyWin={[
        'You post to Instagram, Facebook, Threads, Pinterest or Google Business.',
        `You need X on one account and nothing else. $5 is less than our $${SM.proPrice}.`,
        `You post more than ${SM.proPosts} times a month.`,
      ]}
      weWin={[
        { title: 'You have more than one account', desc: `Publer adds to the bill with each one. Pro stays $${SM.proPrice} for up to ${SM.proAccounts} accounts on each platform.` },
        { title: 'You want the extras without the higher plan', desc: 'AI writing, competitor tracking, recycling and RSS are on our free plan.' },
        { title: 'You run a community', desc: 'Discord and Telegram are both on the free plan.' },
      ]}
      faq={[
        { q: 'How much does Publer cost?', a: 'Professional is $5 a month for one social account, $12 for three, $20 for five and $28 for seven. Business is $10, $21, $35 and $49. Billed yearly, each is 20% less.' },
        { q: 'Is Publer cheaper than SocialMate?', a: `For one account that has to include X, yes: $5 against $${SM.proPrice}. Without X, SocialMate is free for one account on each of 7 platforms. From three accounts up, Publer costs more than Pro.` },
        { q: 'Does Publer have a free plan?', a: `Yes. It covers 3 accounts, not X, with 10 scheduled posts on each. SocialMate's free plan is ${SM.freePosts} posts a month with one account per platform.` },
        { q: 'Does SocialMate post to Instagram or Facebook?', a: 'No, not yet. Publer does, so it is the better pick if you need them.' },
      ]}
      closing={{ title: 'More than one account?', body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms, with no card.` }}
    />
  )
}
