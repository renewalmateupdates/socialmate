import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Onlypult facts read on onlypult.com, Dec 31, 2026. Re-check before changing a number.
export default function VsOnlypultPage() {
  return (
    <VsComparison
      competitor="Onlypult"
      checked="Onlypult facts checked against onlypult.com on Dec 31, 2026."
      intro="Onlypult posts to many networks and now has a permanent free plan with small limits. SocialMate's free plan is larger, and Onlypult reaches Instagram, Facebook and Pinterest."
      them={{ title: "Many networks, small free plan", points: [
        "✅ Instagram, Facebook, TikTok, YouTube, LinkedIn, Threads, Pinterest, Telegram, Bluesky and more",
        "✅ Free plan: 3 profiles, with 5 posts queued on each",
        "✅ AI assistant and link pages",
        "❌ The free plan leaves out X and schedules up to 14 days ahead",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "3 profiles, 5 queued posts each, 14 days ahead", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Cheapest paid plan", them: "Start $25/mo ($17.50 billed yearly): 5 accounts, 2 users", us: `Pro $${SM.proPrice}/mo: ${SM.proAccounts} per platform, ${SM.proSeats} seats` },
        { feature: "For agencies", them: "Agency $65/mo ($45.50 billed yearly): 25 accounts", us: `Agency $${SM.agencyPrice}/mo: 5 client workspaces` },
        { feature: "Telegram, Bluesky", them: "✅", us: "✅ Free" },
        { feature: "Discord, Mastodon", them: "Not listed", us: "✅ Free" },
        { feature: "Instagram, Facebook, Threads, Pinterest", them: "✅", us: "❌" },
      ]}
      theyWin={[
        "You post to Instagram, Facebook, Threads or Pinterest.",
        "You want small landing pages in the same tool.",
      ]}
      weWin={[
        { title: "A bigger free plan", desc: `${SM.freePosts} posts a month, not 5 waiting at a time.` },
        { title: "A lower paid price", desc: `Pro is $${SM.proPrice} a month with ${SM.proSeats} seats.` },
        { title: "Discord and Mastodon", desc: "Both are on the free plan." },
      ]}
      faq={[
        { q: "Does Onlypult have a free plan?", a: "Yes. After a 7-day trial, accounts move to a free plan with 3 profiles, 5 queued posts and 10 drafts on each, up to 14 days ahead." },
        { q: "How much is Onlypult?", a: "Start is $25 a month, SMM $35, Agency $65 and Pro $99. Paying yearly takes 30% off." },
        { q: "Which is better for Instagram?", a: "Onlypult. SocialMate doesn't post to Instagram yet." },
      ]}
      closing={{ title: "Outgrowing 5 queued posts?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
