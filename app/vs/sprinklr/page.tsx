import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Sprinklr facts read on sprinklr.com, Dec 31, 2026. Re-check before changing a number.
export default function VsSprinklrPage() {
  return (
    <VsComparison
      competitor="Sprinklr"
      checked="Sprinklr facts checked against sprinklr.com on Dec 31, 2026."
      intro="Sprinklr is customer experience software for very large companies. SocialMate is a scheduler for creators and small teams."
      them={{ title: "For very large companies", points: [
        "✅ Publishing, listening, ads, care and commerce in one system",
        "✅ Built for many brands and countries",
        "❌ No prices on the pages we could read",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "Not published on its site", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "How you start", them: "Ask for a demo", us: "✅ Sign up and post" },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Made for", them: "Very large companies", us: "Creators and small teams" },
        { feature: "Governance for many brands", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "Hundreds of people post and answer customers for your company.",
      ]}
      weWin={[
        { title: "You can start today", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You know the price", desc: `Pro is $${SM.proPrice} a month and Agency is $${SM.agencyPrice}.` },
        { title: "You make the posts yourself", desc: "AI writing tools and a clip maker are included." },
      ]}
      faq={[
        { q: "How much does Sprinklr cost?", a: "We found no public prices on its site when we checked. You ask for a demo." },
        { q: "Is Sprinklr right for a small business?", a: "Usually not. It's built for large companies with many teams." },
        { q: "Is SocialMate a Sprinklr alternative?", a: "For scheduling posts as a creator or small team, yes." },
      ]}
      closing={{ title: "Not a very large company?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
