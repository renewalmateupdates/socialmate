import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Typefully facts read on typefully.com, Dec 31, 2026. Re-check before changing a number.
export default function VsTypefullyPage() {
  return (
    <VsComparison
      competitor="Typefully"
      checked="Typefully facts checked against typefully.com on Dec 31, 2026."
      intro="Typefully is a clean writing tool for X, LinkedIn, Threads, Bluesky, Mastodon and Substack. SocialMate posts to more kinds of places, with a bigger free plan."
      them={{ title: "The nicer place to write", points: [
        "✅ An excellent editor for threads and text posts",
        "✅ X, LinkedIn, Threads, Bluesky, Mastodon and Substack",
        "✅ X is on the free plan",
        "❌ Only 10 posts a month without paying",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "10 posts a month, X included", us: `✅ ${SM.freePosts} posts a month (X needs Pro)` },
        { feature: "Cheapest paid plan", them: "Creator $99 a year, 1 user", us: `Pro $${SM.proPrice}/mo or $${SM.proAnnual}/yr, ${SM.proSeats} seats` },
        { feature: "For teams", them: "Business $18/mo per social set, billed yearly", us: `Agency $${SM.agencyPrice}/mo, ${SM.agencySeats} seats` },
        { feature: "Bluesky, Mastodon, LinkedIn", them: "✅", us: "✅ Free" },
        { feature: "TikTok, YouTube, Discord, Telegram", them: "Not listed", us: "✅ Free" },
        { feature: "Threads, Substack", them: "✅", us: "❌" },
      ]}
      theyWin={[
        "You write threads on X and want the best editor for them.",
        "You post to Threads or Substack.",
        "You need X without paying, and 10 posts a month is enough.",
      ]}
      weWin={[
        { title: "You post often", desc: `${SM.freePosts} posts a month free, not 10.` },
        { title: "You make video too", desc: "TikTok and YouTube are on the free plan." },
        { title: "You run a community", desc: "So are Discord and Telegram." },
      ]}
      faq={[
        { q: "Does Typefully have a free plan?", a: "Yes: 10 posts a month for 1 user, and it can post to X." },
        { q: "How much is Typefully?", a: "Creator is $99 a year, billed yearly only. Business is $18 a month per social set, billed yearly." },
        { q: "Can SocialMate post threads to X?", a: "Yes, on Pro. Typefully's thread editor is more polished." },
      ]}
      closing={{ title: "Posting more than text?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
