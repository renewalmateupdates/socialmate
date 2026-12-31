import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Crowdfire facts read on crowdfireapp.com, Dec 31, 2026. Re-check before changing a number.
export default function VsCrowdfirePage() {
  return (
    <VsComparison
      competitor="Crowdfire"
      checked="Crowdfire facts checked against crowdfireapp.com on Dec 31, 2026."
      intro="Crowdfire's site now says it is becoming a media platform for news about social media, Web3 and AI, and it no longer shows its scheduler or any prices. If you used it to schedule posts, here is what SocialMate does."
      them={{ title: "Now a media site", points: [
        "✅ 15 years of helping creators manage social media",
        "✅ Its site promises daily news and insights",
        "❌ The site no longer shows a scheduling product",
        "❌ No plans or prices are listed",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "What it is now", them: "A media platform, by its own description", us: "A scheduler with writing and video tools" },
        { feature: "Scheduling", them: "Not shown on its site", us: "✅ 8 platforms, 7 of them free" },
        { feature: "Free plan", them: "None shown", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Paid plan", them: "None shown", us: `$${SM.proPrice}/mo Pro` },
        { feature: "Instagram, Facebook, Pinterest", them: "Not shown", us: "❌" },
        { feature: "Bring in articles to share", them: "Not shown", us: "✅ RSS import, free" },
      ]}
      theyWin={[
        "You want news about social media, which is what Crowdfire says it does now.",
      ]}
      weWin={[
        { title: "A scheduler that's still here", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "Articles to share", desc: "RSS import brings in posts from the sites you choose." },
        { title: "Best times and evergreen posts", desc: "Both are on the free plan." },
      ]}
      faq={[
        { q: "Is Crowdfire shut down?", a: "Its site says it is becoming a media platform, and it no longer shows a scheduling product. We read it on Dec 31, 2026." },
        { q: "What can I use instead of Crowdfire?", a: "SocialMate schedules to TikTok, YouTube, LinkedIn, Bluesky, Mastodon, Discord and Telegram free, and X on Pro. It doesn't post to Instagram, Facebook or Pinterest, so pick another tool if you need those." },
        { q: "Can I move my Crowdfire posts over?", a: "If you still have your posts in a spreadsheet, SocialMate's bulk scheduler can take them in one go." },
      ]}
      closing={{ title: "Looking for a new home for your posts?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
