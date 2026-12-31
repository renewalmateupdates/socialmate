import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Brandwatch facts read on brandwatch.com, Dec 31, 2026. Re-check before changing a number.
export default function VsBrandwatchPage() {
  return (
    <VsComparison
      competitor="Brandwatch"
      checked="Brandwatch facts checked against brandwatch.com on Dec 31, 2026."
      intro="Brandwatch is a large suite for social listening, publishing and customer messages, sold through a demo. SocialMate is a scheduler you can sign up for and use today."
      them={{ title: "Listening and publishing for big brands", points: [
        "✅ Consumer research and social listening",
        "✅ Publishing, ads and one inbox",
        "❌ No prices on its site; you book a demo",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "Not published; ask for a quote", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "How you start", them: "Book a demo", us: "✅ Sign up and post" },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Made for", them: "Large brands and agencies", us: "Creators and small teams" },
        { feature: "Social listening", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You need to know what millions of people say about a brand.",
        "You have a research team and a budget for it.",
      ]}
      weWin={[
        { title: "You can start today", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You know the price", desc: `Pro is $${SM.proPrice} a month and Agency is $${SM.agencyPrice}.` },
        { title: "You make the posts yourself", desc: "AI writing tools and a clip maker are included." },
      ]}
      faq={[
        { q: "How much does Brandwatch cost?", a: "It doesn't publish prices. Its plans page asks you to book a demo." },
        { q: "Can Brandwatch schedule posts?", a: "Yes. Its social media management product has publishing, one inbox and ads." },
        { q: "Is SocialMate a Brandwatch alternative?", a: "For scheduling, yes. For large-scale listening, no." },
      ]}
      closing={{ title: "Just need to post?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
