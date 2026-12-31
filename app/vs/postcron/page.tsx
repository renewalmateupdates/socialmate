import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Postcron facts read on postcron.com, Dec 31, 2026. Re-check before changing a number.
export default function VsPostcronPage() {
  return (
    <VsComparison
      competitor="Postcron"
      checked="Postcron facts checked against postcron.com on Dec 31, 2026."
      intro="Postcron is a simple scheduler with a small free plan. SocialMate's free plan holds more posts and reaches different networks."
      them={{ title: "Simple scheduling", points: [
        "✅ Free plan: 3 accounts and 10 pending posts",
        "✅ Instagram, Facebook, LinkedIn, TikTok, Pinterest and X",
        "✅ Bulk uploader",
        "❌ Personal is $12 a month billed yearly, with 100 pending posts",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "3 accounts, 10 pending posts", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Cheapest paid plan", them: "Personal $12/mo billed yearly: 10 accounts", us: `Pro $${SM.proPrice}/mo: ${SM.proAccounts} per platform` },
        { feature: "First plan with a team member", them: "Entrepreneur $24/mo billed yearly", us: `${SM.freeSeats} seats free` },
        { feature: "For agencies", them: "Corporate $58/mo billed yearly, 5 team members", us: `Agency $${SM.agencyPrice}/mo, ${SM.agencySeats} seats` },
        { feature: "Instagram, Facebook, Pinterest", them: "✅", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You need Instagram, Facebook or Pinterest.",
        "You have many accounts and few posts.",
      ]}
      weWin={[
        { title: "You post often", desc: `${SM.freePosts} posts a month free, not 10 waiting at a time.` },
        { title: "You run a community", desc: "Discord and Telegram are on the free plan." },
        { title: "You want help writing", desc: `AI writing tools are included, with ${SM.freeCredits} credits a month free.` },
      ]}
      faq={[
        { q: "Does Postcron have a free plan?", a: "Yes: 3 social accounts and 10 pending posts." },
        { q: "How much is Postcron?", a: "Billed yearly, Personal is $12 a month, Entrepreneur $24, Corporate $58 and Enterprise $166." },
        { q: "Which networks does Postcron miss?", a: "Its site doesn't list Discord, Telegram, Bluesky or Mastodon. SocialMate posts to all four free." },
      ]}
      closing={{ title: "More than 10 posts waiting?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
