import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Circleboom facts read on circleboom.com, Dec 31, 2026. Until then this page said it had no TikTok or Bluesky.
// Re-check before changing a number.
export default function VsCircleboomPage() {
  return (
    <VsComparison
      competitor="Circleboom"
      checked="Circleboom facts checked against circleboom.com on Dec 31, 2026."
      intro="Circleboom is best known for managing an X account, and also publishes to other networks. SocialMate is a scheduler for 8 platforms, 7 of them on the free plan."
      them={{ title: "Strong X account tools", points: [
        "✅ Tools for cleaning up and growing an X account",
        "✅ Publishes to Instagram, Facebook, LinkedIn, Pinterest, Threads, TikTok, YouTube, Bluesky and Google Business",
        "✅ AI help for writing and designing posts",
        "❌ Doesn't list Discord, Telegram or Mastodon",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Main strength", them: "Managing followers and posts on X", us: "Writing, scheduling and video" },
        { feature: "Free plan", them: "Check Circleboom's pricing page", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "TikTok, YouTube, LinkedIn, Bluesky", them: "✅", us: "✅ Free" },
        { feature: "Discord, Telegram, Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Instagram, Facebook, Threads, Pinterest", them: "✅", us: "❌" },
        { feature: "Follower tools for X", them: "✅", us: "❌" },
        { feature: "Clip maker with captions", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You want to audit or clean up who you follow on X.",
        "You post to Instagram, Facebook, Threads or Pinterest.",
      ]}
      weWin={[
        { title: "Free to start", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "Community platforms", desc: "Post to Discord servers, Telegram channels and Mastodon too." },
        { title: "Video tools included", desc: "Find clips in a long recording, add captions, and post to TikTok and YouTube Shorts." },
      ]}
      faq={[
        { q: "Does Circleboom support TikTok?", a: "Yes, its site lists TikTok, along with YouTube, Threads and Bluesky." },
        { q: "Does Circleboom support Discord or Telegram?", a: "Its site does not list either. SocialMate posts to both on the free plan." },
        { q: "Can SocialMate replace Circleboom for X?", a: "For scheduling posts, yes, on Pro. It has no follower tools, so keep Circleboom if those are what you use." },
      ]}
      closing={{ title: "Posting to more than X?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
