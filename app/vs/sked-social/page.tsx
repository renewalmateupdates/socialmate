import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Sked Social facts read on skedsocial.com, Dec 31, 2026. Re-check before changing a number.
export default function VsSkedSocialPage() {
  return (
    <VsComparison
      competitor="Sked Social"
      checked="Sked Social facts checked against skedsocial.com on Dec 31, 2026."
      intro="Sked Social is a visual planner for brands and agencies, billed yearly. SocialMate costs less and starts free."
      them={{ title: "Visual planning for brands", points: [
        "✅ Visual planner and content approval",
        "✅ Instagram, Facebook, TikTok, Pinterest, Threads, YouTube and LinkedIn",
        "✅ 3 users on the first plan",
        "❌ Grow is $58 a month, billed as $690 a year",
        "❌ No free plan listed, only a 14-day trial",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Cheapest paid plan", them: "Grow $58/mo billed yearly: 3 users, 6 profiles", us: `Pro $${SM.proPrice}/mo: ${SM.proSeats} seats, ${SM.proAccounts} accounts per platform` },
        { feature: "Next plan up", them: "Accelerate $208/mo billed yearly: 6 users, 10 profiles", us: `Agency $${SM.agencyPrice}/mo: ${SM.agencySeats} seats` },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Instagram, Facebook, Threads, Pinterest", them: "✅", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Visual grid planner", them: "✅", us: "❌" },
      ]}
      theyWin={[
        "Instagram is your main platform and the grid matters.",
        "Your brand needs sign-off before anything is posted to Instagram or Facebook.",
      ]}
      weWin={[
        { title: "You want to start free", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You want a lower price", desc: `Pro is $${SM.proPrice} a month.` },
        { title: "You run a community", desc: "Discord and Telegram are on the free plan." },
      ]}
      faq={[
        { q: "How much is Sked Social?", a: "Grow is $58 a month, billed as $690 a year. Accelerate is $208 a month, billed as $2,490 a year." },
        { q: "Does Sked Social have a free plan?", a: "Its pricing page lists a 14-day trial and no free plan." },
        { q: "Is SocialMate good for Instagram?", a: "It doesn't post to Instagram yet. Sked Social does, and has a grid planner." },
      ]}
      closing={{ title: "Not only on Instagram?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
