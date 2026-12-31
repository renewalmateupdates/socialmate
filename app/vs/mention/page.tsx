import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Mention facts read on mention.com, Dec 31, 2026. Re-check before changing a number.
export default function VsMentionPage() {
  return (
    <VsComparison
      competitor="Mention"
      checked="Mention facts checked against mention.com on Dec 31, 2026."
      intro="Mention tracks what people say about a brand online. It is retiring its own publishing tools, so you need a scheduler beside it. SocialMate is one."
      them={{ title: "Monitoring what people say", points: [
        "✅ Tracks a brand on social media and the web",
        "✅ Reports and alerts",
        "❌ It says its Publish and Respond features are being retired",
        "❌ Its plan is billed yearly, and the page we read showed no amount",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "Billed yearly; no amount shown when we checked", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "How you start", them: "Get a demo", us: "✅ Sign up and post" },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Made for", them: "PR and marketing teams", us: "Creators and small teams" },
        { feature: "Brand monitoring", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You need to know when someone mentions your brand anywhere online.",
      ]}
      weWin={[
        { title: "You can start today", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You know the price", desc: `Pro is $${SM.proPrice} a month and Agency is $${SM.agencyPrice}.` },
        { title: "You make the posts yourself", desc: "AI writing tools and a clip maker are included." },
      ]}
      faq={[
        { q: "Can Mention schedule posts?", a: "Not for long. Its pricing page says it is retiring the Publish and Respond features to focus on listening." },
        { q: "How much does Mention cost?", a: "Its plan is billed yearly. No amount was shown when we checked, so ask Mention." },
        { q: "Can I use both?", a: "Yes. Mention tells you what people say, and SocialMate schedules what you post." },
      ]}
      closing={{ title: "Need somewhere to publish?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
