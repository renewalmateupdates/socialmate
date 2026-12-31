import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// FeedHive facts read on feedhive.com, Dec 31, 2026. Re-check before changing a number.
export default function VsFeedHivePage() {
  return (
    <VsComparison
      competitor="FeedHive"
      checked="FeedHive facts checked against feedhive.com on Dec 31, 2026."
      intro="FeedHive is a scheduler with AI help and repeating posts, billed yearly. SocialMate starts free and adds Discord, Telegram, Bluesky and Mastodon."
      them={{ title: "AI help and repeating posts", points: [
        "✅ Instagram, Facebook, LinkedIn, TikTok, X and YouTube Shorts",
        "✅ AI writing and post recycling",
        "❌ Creator is $15 a month, billed as $180 a year",
        "❌ No free plan listed",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Cheapest paid plan", them: "Creator $15/mo billed yearly", us: `Pro $${SM.proPrice}/mo or $${SM.proAnnual}/yr` },
        { feature: "Next plans up", them: "Brand $22/mo and Business $69/mo, billed yearly", us: `Agency $${SM.agencyPrice}/mo` },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "TikTok, YouTube, LinkedIn", them: "✅", us: "✅ Free" },
        { feature: "Instagram, Facebook", them: "✅", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You post to Instagram or Facebook.",
      ]}
      weWin={[
        { title: "You want to start free", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You run a community", desc: "Discord and Telegram are on the free plan." },
        { title: "You make video", desc: "A clip maker with captions is included." },
      ]}
      faq={[
        { q: "How much is FeedHive?", a: "Billed yearly, Creator is $15 a month, Brand $22, Business $69 and Agency $239." },
        { q: "Does FeedHive support TikTok?", a: "Yes, its site lists a TikTok scheduler, along with YouTube Shorts." },
        { q: "Does FeedHive post to Discord or Bluesky?", a: "Its site doesn't list either. SocialMate posts to both free." },
      ]}
      closing={{ title: "Want to try before paying for a year?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
