import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Sprout Social facts read on sproutsocial.com/pricing, Dec 31, 2026. Until then this page said $249 was its cheapest plan.
// Re-check before changing a number.
export default function VsSproutSocialPage() {
  return (
    <VsComparison
      competitor="Sprout Social"
      checked="Sprout Social facts checked against sproutsocial.com/pricing on Dec 31, 2026."
      intro="Sprout Social is built for marketing teams that need reporting, listening and a shared inbox. SocialMate is built for creators and small teams that need to write, schedule and post."
      them={{ title: "Built for marketing teams", points: [
        "✅ Deep reporting, social listening and a shared inbox",
        "✅ Approvals, tagging and customer care tools on higher plans",
        "✅ Posts to Instagram, Facebook, LinkedIn, TikTok, Bluesky and more",
        "❌ No free plan, only a trial",
        "❌ Priced per seat: Essentials is $79 a month billed yearly, or $99 monthly",
      ] }}
      us={{ title: "Free to start, one low price", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "❌ Free trial only", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Cheapest plan", them: "$79 per seat/mo billed yearly, $99 monthly", us: `$${SM.proPrice}/mo ($${SM.proAnnual}/yr)` },
        { feature: "Next plan up", them: "Standard, $199 per seat/mo billed yearly, 5 profiles", us: `Agency, $${SM.agencyPrice}/mo with ${SM.agencySeats} seats` },
        { feature: "Extra people", them: "Each seat is billed", us: `${SM.proSeats} seats included on Pro` },
        { feature: "Bluesky", them: "✅", us: "✅ Free" },
        { feature: "Discord, Telegram, Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Instagram, Facebook, Pinterest", them: "✅", us: "❌" },
        { feature: "Reporting and listening", them: "✅ A strength", us: "Likes and replies from Bluesky and Mastodon" },
      ]}
      theyWin={[
        "You report to a marketing department and need detailed analytics or social listening.",
        "Several people answer comments and messages from one inbox.",
        "You post to Instagram, Facebook or Pinterest.",
      ]}
      weWin={[
        { title: "Start without paying", desc: `The free plan covers ${SM.freePosts} posts a month and does not run out like a trial.` },
        { title: "Your team is included", desc: `Pro has ${SM.proSeats} seats and Agency has ${SM.agencySeats}, for one price.` },
        { title: "Community platforms", desc: "Post to Discord servers, Telegram channels and Mastodon from the same box." },
      ]}
      faq={[
        { q: "How much does Sprout Social cost?", a: "On Dec 31, 2026 its site listed Essentials at $79 a seat each month billed yearly, or $99 billed monthly. Standard was $199, Professional $299 and Advanced $399 a seat, billed yearly." },
        { q: "Does Sprout Social have a free plan?", a: `No. It has a free trial. SocialMate has a free plan with ${SM.freePosts} posts a month.` },
        { q: "Does Sprout Social support Bluesky?", a: "Yes. Its integrations page lists Bluesky for publishing. It does not list Discord, Telegram or Mastodon." },
      ]}
      closing={{ title: "Only need to write and schedule?", body: `Start free with ${SM.freePosts} posts a month on 7 platforms. No card.` }}
    />
  )
}
