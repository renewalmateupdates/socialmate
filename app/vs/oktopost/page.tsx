import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Oktopost facts read on oktopost.com, Dec 31, 2026. Re-check before changing a number.
export default function VsOktopostPage() {
  return (
    <VsComparison
      competitor="Oktopost"
      checked="Oktopost facts checked against oktopost.com on Dec 31, 2026."
      intro="Oktopost is social media software for B2B marketing teams, sold on yearly plans by quote. SocialMate is a scheduler you can start free."
      them={{ title: "For B2B marketing teams", points: [
        "✅ LinkedIn publishing and employee advocacy",
        "✅ Connects social media to your CRM",
        "❌ Yearly plans, priced by quote",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "Yearly plans, by quote", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "How you start", them: "Book a call", us: "✅ Sign up and post" },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Made for", them: "B2B marketing teams", us: "Creators and small teams" },
        { feature: "Employee advocacy and CRM reports", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You need to show which deals came from social media.",
        "You want employees to share company posts.",
      ]}
      weWin={[
        { title: "You can start today", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You know the price", desc: `Pro is $${SM.proPrice} a month and Agency is $${SM.agencyPrice}.` },
        { title: "You make the posts yourself", desc: "AI writing tools and a clip maker are included." },
      ]}
      faq={[
        { q: "How much does Oktopost cost?", a: "It doesn't publish prices. Its pricing page says plans are yearly and the quote depends on team size and add-ons." },
        { q: "Does Oktopost have a free plan?", a: "None is listed." },
        { q: "Is SocialMate good for LinkedIn?", a: "Yes, for scheduling to a personal profile, on the free plan. It doesn't post to Company Pages yet." },
      ]}
      closing={{ title: "No CRM to connect?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
