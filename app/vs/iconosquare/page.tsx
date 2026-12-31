import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Iconosquare facts read on iconosquare.com, Dec 31, 2026. Re-check before changing a number.
export default function VsIconosquarePage() {
  return (
    <VsComparison
      competitor="Iconosquare"
      checked="Iconosquare facts checked against iconosquare.com on Dec 31, 2026."
      intro="Iconosquare is analytics first, with scheduling included and a free plan. SocialMate is a scheduler first, with basic analytics."
      them={{ title: "The stronger analytics tool", points: [
        "✅ Free plan: 2 profiles, each with 10 posts a month",
        "✅ Starter from $10 a month billed yearly for 3 profiles",
        "✅ Detailed Instagram, TikTok and Facebook analytics",
        "❌ Discord, Telegram, Bluesky and Mastodon aren't listed",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "2 profiles, 10 posts a month each, 1 user", us: `✅ ${SM.freePosts} posts a month, ${SM.freeSeats} seats` },
        { feature: "Cheapest paid plan", them: "Starter from $10/mo billed yearly: 30 posts a month", us: `Pro $${SM.proPrice}/mo: ${SM.proPosts} posts a month` },
        { feature: "Next plan up", them: "Launch from $39/mo billed yearly: 100 posts a month", us: `Agency $${SM.agencyPrice}/mo: ${SM.agencyPosts} posts a month` },
        { feature: "Analytics", them: "✅ Its main strength", us: "Basic, for your own posts" },
        { feature: "Instagram, Facebook, Threads, Pinterest", them: "✅", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "Analytics matter more to you than scheduling.",
        "Instagram or Facebook is your main platform.",
      ]}
      weWin={[
        { title: "You post often", desc: `The free plan has ${SM.freePosts} posts a month, and Pro has ${SM.proPosts}.` },
        { title: "You run a community", desc: "Post to Discord servers and Telegram channels on the free plan." },
        { title: "You make video", desc: "Clip maker and captions are free." },
      ]}
      faq={[
        { q: "Does Iconosquare have a free plan?", a: "Yes: 2 social profiles, 1 user and 10 posts a month per profile, with a month of analytics history." },
        { q: "How much does Iconosquare cost?", a: "Starter is from $10 a month, Launch from $39 and Scale from $79, all billed yearly. Prices rise with the number of profiles." },
        { q: "Is SocialMate as good for analytics?", a: "No. Iconosquare goes much deeper. SocialMate covers the basics and does more on scheduling." },
      ]}
      closing={{ title: "Need to post more than you measure?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
