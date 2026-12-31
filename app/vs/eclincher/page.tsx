import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// eClincher facts read on eclincher.com, Dec 31, 2026. Re-check before changing a number.
export default function VseClincherPage() {
  return (
    <VsComparison
      competitor="eClincher"
      checked="eClincher facts checked against eclincher.com on Dec 31, 2026."
      intro="eClincher is a suite for agencies and brands with an inbox, reviews and local listings. SocialMate is a scheduler for creators and small teams."
      them={{ title: "A suite for agencies", points: [
        "✅ Inbox, reviews, listings and reports",
        "✅ Instagram, Facebook, Google Business and Pinterest",
        "❌ Standard is $149 a month, or $134 billed yearly",
        "❌ No free plan listed, only a 14-day trial",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Cheapest paid plan", them: "Standard $149/mo ($134 billed yearly)", us: `Pro $${SM.proPrice}/mo` },
        { feature: "Next plan up", them: "Professional $349/mo ($314 billed yearly)", us: `Agency $${SM.agencyPrice}/mo` },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Inbox and reviews", them: "✅ Its main strength", us: "Basic inbox" },
        { feature: "Instagram, Facebook, Pinterest, Google Business", them: "✅", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You manage reviews and local listings for clients.",
        "You need one inbox for Instagram and Facebook.",
      ]}
      weWin={[
        { title: "You mostly need to schedule", desc: `Pro is $${SM.proPrice} a month.` },
        { title: "Free to start", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You run a community", desc: "Discord and Telegram are on the free plan." },
      ]}
      faq={[
        { q: "How much is eClincher?", a: "Standard is $149 a month and Professional is $349, or $134 and $314 billed yearly. Listings and AI search tools are priced separately." },
        { q: "Does eClincher have a free plan?", a: "Its pricing page lists a 14-day trial and no free plan." },
        { q: "Can SocialMate replace eClincher?", a: "For scheduling and writing, yes. It has no review management or local listings." },
      ]}
      closing={{ title: "Just need to schedule?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
