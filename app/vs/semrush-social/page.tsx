import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Semrush Social facts read on semrush.com, Dec 31, 2026. Re-check before changing a number.
export default function VsSemrushSocialPage() {
  return (
    <VsComparison
      competitor="Semrush Social"
      checked="Semrush Social facts checked against semrush.com on Dec 31, 2026."
      intro="Semrush Social is the social media part of a large search marketing suite. SocialMate is a scheduler on its own, with a free plan."
      them={{ title: "Part of a search marketing suite", points: [
        "✅ Scheduling, tracking and competitor reports",
        "✅ Sits next to Semrush's search tools",
        "❌ Its most advanced social plan is $250 a month",
        "❌ Its search plans start at $139 a month, or $117.33 billed yearly",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Main job", them: "Search and marketing data", us: "Writing and scheduling posts" },
        { feature: "Price", them: "Search plans from $139/mo; the top social plan is $250/mo", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "Free posts", them: "Check Semrush's plans", us: `✅ ${SM.freePosts} a month` },
        { feature: "Search and keyword tools", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You already pay for Semrush.",
        "You want search and social reports side by side.",
      ]}
      weWin={[
        { title: "You only need to post", desc: `Pro is $${SM.proPrice} a month.` },
        { title: "Free to start", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You make video", desc: "A clip maker with captions is included." },
      ]}
      faq={[
        { q: "How much is Semrush Social?", a: "Its page lists the most advanced social plan at $250 a month after a 7-day trial. Semrush's search plans start at $139 a month." },
        { q: "Do I need Semrush to schedule posts?", a: "No. If scheduling is the job, a scheduler costs far less." },
        { q: "Does SocialMate do keyword research?", a: "No." },
      ]}
      closing={{ title: "Only need to schedule?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
