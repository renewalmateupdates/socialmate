import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Agorapulse facts read on agorapulse.com, Dec 31, 2026. Re-check before changing a number.
export default function VsAgorapulsePage() {
  return (
    <VsComparison
      competitor="Agorapulse"
      checked="Agorapulse facts checked against agorapulse.com on Dec 31, 2026."
      intro="Agorapulse is a team inbox, publishing and reporting tool, priced per user. SocialMate is a scheduler with a free plan and one price for the whole team."
      them={{ title: "Strong inbox and reports, priced per user", points: [
        "✅ One inbox for messages and comments",
        "✅ Reports for teams and clients",
        "❌ Standard is $79 a month per user billed yearly, or $99 monthly",
        "❌ Professional is $119 and Advanced $149 per user, billed yearly",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Cheapest paid plan", them: "$79/mo per user billed yearly ($99 monthly)", us: `$${SM.proPrice}/mo for ${SM.proSeats} seats` },
        { feature: "Free plan", them: "A free plan after the 30-day trial", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Three people", them: "$237/mo on Standard, billed yearly", us: `$${SM.proPrice}/mo on Pro` },
        { feature: "Bluesky", them: "✅", us: "✅ Free" },
        { feature: "Discord, Telegram, Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Instagram, Facebook", them: "✅", us: "❌" },
        { feature: "Shared inbox", them: "✅ Its main strength", us: "Basic" },
      ]}
      theyWin={[
        "Several people answer comments and messages all day.",
        "You need client reports for Instagram and Facebook.",
      ]}
      weWin={[
        { title: "Priced for a team, not per person", desc: `Pro is $${SM.proPrice} a month with ${SM.proSeats} seats included.` },
        { title: "Free to start", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "Community platforms", desc: "Post to Discord servers, Telegram channels and Mastodon too." },
      ]}
      faq={[
        { q: "How much does Agorapulse cost?", a: "Standard is $79 a month per user billed yearly, or $99 billed monthly. Professional is $119 and Advanced is $149 per user, billed yearly." },
        { q: "Does Agorapulse have a free plan?", a: "Its pricing page says you can keep using a free plan after the 30-day trial. Check there for what it includes." },
        { q: "Can SocialMate replace Agorapulse?", a: "For scheduling and writing, yes. For a busy shared inbox or Instagram and Facebook reports, Agorapulse does more." },
      ]}
      closing={{ title: "Need scheduling more than an inbox?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
