import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// OneUp facts read on oneupapp.io, Dec 31, 2026. Until then this page said it had no Discord, Bluesky or AI.
// Re-check before changing a number.
export default function VsOneUpPage() {
  return (
    <VsComparison
      competitor="OneUp"
      checked="OneUp facts checked against oneupapp.io on Dec 31, 2026."
      intro="OneUp is a scheduler for 12 networks with strong repeating posts. SocialMate has a free plan, writing tools and a clip maker, and posts to Telegram and Mastodon."
      them={{ title: "Repeating posts on 12 networks", points: [
        "✅ Posts to Instagram, Facebook, Threads, Pinterest, Snapchat, Google Business, Bluesky and Discord",
        "✅ Repeating posts, with AI variations so each one reads differently",
        "✅ Analytics and a social inbox",
        "❌ No free plan, only a 7-day trial",
        "❌ Doesn't list Telegram or Mastodon",
      ] }}
      us={{ title: "A free plan with writing and video tools", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "❌ 7-day trial", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Networks", them: "12", us: `${SM.livePlatforms.length}` },
        { feature: "Bluesky and Discord", them: "✅", us: "✅ Free" },
        { feature: "Telegram and Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Instagram, Threads, Pinterest, Snapchat", them: "✅", us: "❌" },
        { feature: "Repeating posts", them: "✅ A strength", us: "✅ Free" },
        { feature: "Clip maker with captions", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You post to Instagram, Threads, Pinterest, Snapchat or Google Business.",
        "Repeating posts are most of what you do.",
      ]}
      weWin={[
        { title: "A plan that stays free", desc: `${SM.freePosts} posts a month, with no trial clock and no card.` },
        { title: "Telegram and Mastodon", desc: "Post to your channel or your instance from the same box as everything else." },
        { title: "Video tools included", desc: "Find clips in a long recording, add captions, and post to TikTok and YouTube Shorts." },
      ]}
      faq={[
        { q: "Does OneUp have a free plan?", a: `No. Its site says every plan includes a 7-day free trial. SocialMate has a free plan with ${SM.freePosts} posts a month.` },
        { q: "Does OneUp post to Discord?", a: "Yes, its site lists Discord and Bluesky. It does not list Telegram or Mastodon." },
        { q: "Can SocialMate repeat posts like OneUp?", a: "Yes. You can mark a post as evergreen on any plan and it goes back in the queue." },
      ]}
      closing={{ title: "Want to try it for longer than a week?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
