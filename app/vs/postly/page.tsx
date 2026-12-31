import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Postly facts read on postly.ai, Dec 31, 2026. Until then this page said it had no Discord, Telegram or Bluesky.
// Re-check before changing a number.
export default function VsPostlyPage() {
  return (
    <VsComparison
      competitor="Postly"
      checked="Postly facts checked against postly.ai on Dec 31, 2026."
      intro="Postly covers social posting, messaging, email newsletters and more in one product. SocialMate does fewer things: write, schedule and post to 8 platforms, 7 of them on the free plan."
      them={{ title: "Social, messaging and email together", points: [
        "✅ Posts to Instagram, Facebook, TikTok, YouTube, Threads, Pinterest, Bluesky and more",
        "✅ Discord, Telegram, WhatsApp and Slack",
        "✅ Email newsletters and CRM as add-ons",
        "❌ AI Studio, CRM and email are paid add-ons",
        "❌ Doesn't list Mastodon",
      ] }}
      us={{ title: "Simple, with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "Check Postly's pricing page", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Discord and Telegram", them: "✅", us: "✅ Free" },
        { feature: "Bluesky", them: "✅", us: "✅ Free" },
        { feature: "Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Instagram, Facebook, Threads, Pinterest", them: "✅", us: "❌" },
        { feature: "Email newsletters", them: "✅ Add-on", us: "❌" },
        { feature: "Clip maker with captions", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You want social posts, WhatsApp and email newsletters in one place.",
        "You post to Instagram, Facebook, Threads or Pinterest.",
      ]}
      weWin={[
        { title: "Free without a trial", desc: `${SM.freePosts} posts a month on 7 platforms, with no card.` },
        { title: "One flat price", desc: `Pro is $${SM.proPrice} a month for up to ${SM.proAccounts} accounts on each platform.` },
        { title: "Video tools included", desc: "Find clips in a long recording, add captions, and post to TikTok and YouTube Shorts." },
      ]}
      faq={[
        { q: "Does Postly support Discord and Telegram?", a: "Yes, its site lists both. SocialMate posts to both on the free plan." },
        { q: "Does Postly support Mastodon?", a: "Its site does not list Mastodon. SocialMate posts to any Mastodon server, free." },
        { q: "Does SocialMate send email newsletters?", a: "No. If you want posts and newsletters from one tool, Postly is the better fit." },
      ]}
      closing={{ title: "Just need to post?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
