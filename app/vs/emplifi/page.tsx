import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Emplifi facts read on emplifi.io, Dec 31, 2026. Re-check before changing a number.
export default function VsEmplifiPage() {
  return (
    <VsComparison
      competitor="Emplifi"
      checked="Emplifi facts checked against emplifi.io on Dec 31, 2026."
      intro="Emplifi is a suite for large social and customer care teams. SocialMate is a scheduler for creators and small teams."
      them={{ title: "A suite for large teams", points: [
        "✅ Publishing, one inbox, analytics and influencer tools",
        "✅ Reviews and customer care products",
        "❌ Plans start at $1,249 a month",
        "❌ You book a meeting to buy",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "From $1,249/mo", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "How you start", them: "Book a meeting", us: "✅ Sign up and post" },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Made for", them: "Mid-sized and large teams", us: "Creators and small teams" },
        { feature: "Influencer and customer care tools", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You run social media and customer care for a large brand.",
      ]}
      weWin={[
        { title: "You can start today", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You know the price", desc: `Pro is $${SM.proPrice} a month and Agency is $${SM.agencyPrice}.` },
        { title: "You make the posts yourself", desc: "AI writing tools and a clip maker are included." },
      ]}
      faq={[
        { q: "How much does Emplifi cost?", a: "Its pricing page starts at $1,249 a month, with the next plan from $2,499. Larger plans are by quote." },
        { q: "Does Emplifi have a free plan?", a: "None is listed." },
        { q: "Is SocialMate an Emplifi alternative?", a: "For scheduling and writing posts, yes. It has no influencer or customer care products." },
      ]}
      closing={{ title: "Not a large team?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
