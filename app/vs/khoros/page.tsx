import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Khoros facts read on khoros.ai, Dec 31, 2026. Re-check before changing a number.
export default function VsKhorosPage() {
  return (
    <VsComparison
      competitor="Khoros"
      checked="Khoros facts checked against khoros.ai on Dec 31, 2026."
      intro="Khoros runs online communities and social media care for large companies. SocialMate is a scheduler for creators and small teams."
      them={{ title: "Communities and care for large companies", points: [
        "✅ Hosted brand communities",
        "✅ Social publishing, listening and care",
        "❌ No prices on its site",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "Not published; ask for a quote", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "How you start", them: "Talk to its team", us: "✅ Sign up and post" },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Made for", them: "Large companies", us: "Creators and small teams" },
        { feature: "Hosted brand communities", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You need a community site for your customers.",
        "Many people answer customers on social media every day.",
      ]}
      weWin={[
        { title: "You can start today", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You know the price", desc: `Pro is $${SM.proPrice} a month and Agency is $${SM.agencyPrice}.` },
        { title: "You make the posts yourself", desc: "AI writing tools and a clip maker are included." },
      ]}
      faq={[
        { q: "How much does Khoros cost?", a: "It doesn't publish prices on its site." },
        { q: "Can Khoros schedule social posts?", a: "Yes, its social product covers publishing, listening and care." },
        { q: "Is SocialMate a Khoros alternative?", a: "For scheduling posts, yes. It doesn't host communities or run a support desk." },
      ]}
      closing={{ title: "Small team?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
