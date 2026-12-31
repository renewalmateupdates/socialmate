import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// NapoleonCat facts read on napoleoncat.com, Dec 31, 2026. Re-check before changing a number.
export default function VsNapoleonCatPage() {
  return (
    <VsComparison
      competitor="NapoleonCat"
      checked="NapoleonCat facts checked against napoleoncat.com on Dec 31, 2026."
      intro="NapoleonCat is for teams that answer a lot of comments and messages. SocialMate is for people who mostly need to schedule."
      them={{ title: "Built for busy inboxes", points: [
        "✅ Automatic moderation of comments and messages",
        "✅ Analytics and reports",
        "❌ Plans start at $79 a month billed yearly, or $89 monthly",
        "❌ No free plan listed",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Cheapest paid plan", them: "From $79/mo billed yearly ($89 monthly): 2 users, 5 profiles", us: `Pro $${SM.proPrice}/mo: ${SM.proSeats} seats, ${SM.proAccounts} accounts per platform` },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Automatic moderation", them: "✅ Its main strength", us: "❌" },
        { feature: "Instagram, Facebook", them: "✅", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You get more comments than you can answer.",
        "You need spam hidden on Instagram and Facebook automatically.",
      ]}
      weWin={[
        { title: "You mostly need to schedule", desc: `Pro is $${SM.proPrice} a month.` },
        { title: "Free to start", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You run a community", desc: "Discord and Telegram are on the free plan." },
      ]}
      faq={[
        { q: "How much is NapoleonCat?", a: "Plans start at $79 a month billed yearly, or $89 billed monthly, with 2 users and 5 profiles." },
        { q: "Does NapoleonCat have a free plan?", a: "Its pricing page lists a free trial and no free plan." },
        { q: "Does SocialMate moderate comments?", a: "No. If that's the job, NapoleonCat is the better pick." },
      ]}
      closing={{ title: "Need scheduling, not moderation?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
