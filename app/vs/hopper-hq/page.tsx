import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Hopper HQ facts read on hopperhq.com, Dec 31, 2026. Re-check before changing a number.
export default function VsHopperHQPage() {
  return (
    <VsComparison
      competitor="Hopper HQ"
      checked="Hopper HQ facts checked against hopperhq.com on Dec 31, 2026."
      intro="Hopper HQ is a visual planner that charges per connected account. SocialMate has a free plan and one price for all your accounts."
      them={{ title: "Visual planning, priced per account", points: [
        "✅ Drag-and-drop grid planner",
        "✅ Unlimited posts, link in bio and an AI assistant on every plan",
        "✅ Instagram, Facebook, TikTok, Threads, X, Bluesky, LinkedIn, Pinterest and YouTube",
        "❌ No free plan listed, only a 14-day trial",
        "❌ Every account you add costs more",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "Grow: $6/mo per account ($5 billed yearly)", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "One account", them: "$6/mo on Grow ($5 billed yearly)", us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: "Five accounts", them: "$30/mo on Grow ($25 billed yearly)", us: `$0, or $${SM.proPrice}/mo with X` },
        { feature: "More than one user", them: "Scale: $12/mo per account ($10 billed yearly)", us: `${SM.freeSeats} seats free, ${SM.proSeats} on Pro` },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Instagram, Facebook, Threads, Pinterest", them: "✅", us: "❌" },
        { feature: "Discord, Telegram, Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Instagram grid planner", them: "✅", us: "❌" },
      ]}
      theyWin={[
        "You plan an Instagram grid by eye.",
        "You have one or two accounts and need Instagram, Facebook or Pinterest.",
      ]}
      weWin={[
        { title: "You have several accounts", desc: "The price doesn't go up with each one." },
        { title: "Free to start", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You run a community", desc: "Discord and Telegram are on the free plan." },
      ]}
      faq={[
        { q: "How much is Hopper HQ?", a: "Grow is $6 a month per connected account, or $5 billed yearly, with 1 user. Scale is $12, or $10 billed yearly, with unlimited users." },
        { q: "Does Hopper HQ have a free plan?", a: "Its pricing page lists a 14-day trial and no free plan." },
        { q: "Does SocialMate have a grid planner?", a: "No, and it doesn't post to Instagram yet. Hopper HQ is the better pick for that." },
      ]}
      closing={{ title: "More accounts than one?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
