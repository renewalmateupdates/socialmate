import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Audiense facts read on audiense.com, Dec 31, 2026. Re-check before changing a number.
export default function VsAudiensePage() {
  return (
    <VsComparison
      competitor="Audiense"
      checked="Audiense facts checked against audiense.com on Dec 31, 2026."
      intro="Audiense studies who your audience is. SocialMate schedules what you post to them. They do different jobs."
      them={{ title: "Audience research", points: [
        "✅ Groups an audience by interests and behavior",
        "✅ Useful for planning campaigns",
        "❌ No prices on its public pages",
        "❌ Not a post scheduler",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "Not published on its site", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "How you start", them: "Through its site", us: "✅ Sign up and post" },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Made for", them: "Marketing teams and agencies", us: "Creators and small teams" },
        { feature: "Audience research", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You need to know who follows a brand before you spend on a campaign.",
      ]}
      weWin={[
        { title: "You can start today", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You know the price", desc: `Pro is $${SM.proPrice} a month and Agency is $${SM.agencyPrice}.` },
        { title: "You make the posts yourself", desc: "AI writing tools and a clip maker are included." },
      ]}
      faq={[
        { q: "How much does Audiense cost?", a: "We found no prices on its public pages when we checked." },
        { q: "Can Audiense schedule posts?", a: "It's an audience research tool, not a scheduler." },
        { q: "Can I use both?", a: "Yes. Use Audiense to learn who you're talking to, and SocialMate to write and schedule." },
      ]}
      closing={{ title: "Ready to post?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
