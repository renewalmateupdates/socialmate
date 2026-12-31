import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Combin facts read on combin.com, Dec 31, 2026. Re-check before changing a number.
export default function VsCombinPage() {
  return (
    <VsComparison
      competitor="Combin"
      checked="Combin facts checked against combin.com on Dec 31, 2026."
      intro="Combin was an Instagram growth and scheduling tool. Its address now opens Waveroom, a recording tool, and Combin's own pages are gone. Here is what SocialMate does, and what it doesn't."
      them={{ title: "No longer at its address", points: [
        "✅ It was built only for Instagram",
        "❌ combin.com now opens Waveroom, an online recording studio",
        "❌ No Combin plans or prices are shown",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "What its address shows", them: "Waveroom, a recording tool", us: "A scheduler with writing and video tools" },
        { feature: "Instagram", them: "It was Instagram only", us: "❌ Not yet" },
        { feature: "Other platforms", them: "None", us: "✅ 8, with 7 of them free" },
        { feature: "Free plan", them: "None shown", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Finding people to follow", them: "It was a main feature", us: "❌ Not offered" },
      ]}
      theyWin={[
        "You need Instagram. SocialMate doesn't post there yet, so choose a tool that does.",
      ]}
      weWin={[
        { title: "You post in more places than Instagram", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You want help writing", desc: `AI writing tools are included, with ${SM.freeCredits} credits a month free.` },
      ]}
      faq={[
        { q: "Is Combin still available?", a: "When we checked on Dec 31, 2026, combin.com opened a different product, Waveroom, and showed no Combin plans." },
        { q: "Is SocialMate a replacement for Combin?", a: "Not for Instagram. It helps if you also post to TikTok, YouTube, LinkedIn, Bluesky, Mastodon, Discord or Telegram." },
      ]}
      closing={{ title: "Posting beyond Instagram?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
