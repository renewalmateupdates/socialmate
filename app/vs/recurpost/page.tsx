import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// RecurPost facts read on recurpost.com, Dec 31, 2026. Re-check before changing a number.
export default function VsRecurPostPage() {
  return (
    <VsComparison
      competitor="RecurPost"
      checked="RecurPost facts checked against recurpost.com on Dec 31, 2026."
      intro="RecurPost is built around libraries of posts that repeat. SocialMate has repeating posts too, on the free plan."
      them={{ title: "Built for repeating posts", points: [
        "✅ Libraries of posts that recycle on a schedule",
        "✅ Starter is $9 a month for 2 accounts, with 10 posts a day on each",
        "✅ Instagram, Facebook, Pinterest and Google Business",
        "❌ No permanent free plan, only a 14-day trial",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "❌ 14-day trial", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Cheapest paid plan", them: "Starter $9/mo: 2 accounts, 1 user", us: `Pro $${SM.proPrice}/mo: ${SM.proAccounts} per platform, ${SM.proSeats} seats` },
        { feature: "Five accounts", them: "Personal $25/mo", us: `Free, or $${SM.proPrice}/mo with X` },
        { feature: "For agencies", them: "Agency $79/mo: 20 accounts, 3 users", us: `Agency $${SM.agencyPrice}/mo: ${SM.agencySeats} seats` },
        { feature: "Repeating posts", them: "✅ Its main strength", us: "✅ Free" },
        { feature: "Bluesky", them: "✅", us: "✅ Free" },
        { feature: "Discord, Telegram, Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Instagram, Facebook, Pinterest", them: "✅", us: "❌" },
      ]}
      theyWin={[
        "You run many libraries of repeating posts, sorted by topic or season.",
        "You post to Instagram, Facebook or Google Business.",
      ]}
      weWin={[
        { title: "You want repeating posts free", desc: "Mark a post evergreen and it goes out again on its own." },
        { title: "Free to start", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "Your team is more than one", desc: `${SM.freeSeats} seats are free, and Pro has ${SM.proSeats}.` },
      ]}
      faq={[
        { q: "Does RecurPost have a free plan?", a: "No. Its pricing page says there is no permanent free plan, only a 14-day trial without a card." },
        { q: "How much is RecurPost?", a: "Starter is $9 a month for 2 accounts, Personal $25 for 5 and Agency $79 for 20. More accounts are $4 a month each." },
        { q: "Does SocialMate recycle posts?", a: "Yes, on the free plan. RecurPost has more ways to sort them into libraries." },
      ]}
      closing={{ title: "Want your best posts to repeat?", body: `SocialMate does it on the free plan, with ${SM.freePosts} posts a month.` }}
    />
  )
}
