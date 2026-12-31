import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Linktree facts read on linktr.ee, Dec 31, 2026. Re-check before changing a number.
export default function VsLinktreePage() {
  return (
    <VsComparison
      competitor="Linktree"
      checked="Linktree facts checked against linktr.ee on Dec 31, 2026."
      intro="Linktree is the best-known link in bio page, and its paid plans now schedule social posts too. SocialMate is a scheduler with a link in bio page on the free plan."
      them={{ title: "The best-known link page", points: [
        "✅ Free page with unlimited basic links",
        "✅ Payments, mailing lists and many integrations",
        "✅ Social media scheduling is listed on its paid plans",
        "❌ Starter is $9 a month, Pro $17 and Premium $35, or less billed yearly",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Link page", them: "✅ Its main strength", us: "✅ Free" },
        { feature: "Cheapest paid plan", them: "Starter $9/mo ($7 billed yearly)", us: `Pro $${SM.proPrice}/mo ($${SM.proAnnual} a year)` },
        { feature: "Pro plan", them: "$17/mo ($14 billed yearly)", us: `$${SM.proPrice}/mo` },
        { feature: "Scheduling posts", them: "Listed on its paid plans", us: `✅ Free: ${SM.freePosts} posts a month` },
        { feature: "Selling from the page", them: "✅", us: "Tips" },
        { feature: "Discord, Telegram, Bluesky, Mastodon posts", them: "Not listed", us: "✅ Free" },
        { feature: "AI writing tools", them: "AI integrations", us: `✅ ${SM.freeCredits} credits a month free` },
      ]}
      theyWin={[
        "Your link page is the main thing, and you want the most options for it.",
        "You sell products or collect emails from the page.",
      ]}
      weWin={[
        { title: "You post every week", desc: `Scheduling is on the free plan, with ${SM.freePosts} posts a month.` },
        { title: "You want one free tool for both", desc: "The link page and the scheduler come together." },
        { title: "You post in several places", desc: "7 platforms are free, and X is on Pro." },
      ]}
      faq={[
        { q: "Does Linktree schedule posts?", a: "Yes. Its pricing page lists social media scheduling on paid plans." },
        { q: "How much is Linktree?", a: "There is a free plan. Starter is $9 a month, Pro $17 and Premium $35, or $7, $14 and $30 billed yearly." },
        { q: "Is SocialMate's link page free?", a: "Yes, with click counts and a QR code." },
      ]}
      closing={{ title: "Need the page and the posts?", body: `SocialMate has both on the free plan, with ${SM.freePosts} posts a month.` }}
    />
  )
}
