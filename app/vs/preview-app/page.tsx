import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Preview App facts read on thepreviewapp.com, Dec 31, 2026. Re-check before changing a number.
export default function VsPreviewAppPage() {
  return (
    <VsComparison
      competitor="Preview App"
      checked="Preview App facts checked against thepreviewapp.com on Dec 31, 2026."
      intro="Preview is a visual planner for Instagram that also handles TikTok and Facebook. SocialMate is a scheduler for 8 other places to post."
      them={{ title: "Instagram planning by eye", points: [
        "✅ Instagram feed planner with editing and presets",
        "✅ Posts, carousels, Reels, Stories, TikTok and Facebook",
        "✅ Pro is $6.67 a month billed yearly",
        "❌ Discord, Telegram, Bluesky and Mastodon aren't listed",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Paid plans", them: "Pro $6.67/mo and Premium $12.50/mo, billed yearly", us: `Pro $${SM.proPrice}/mo or $${SM.proAnnual}/yr` },
        { feature: "Instagram feed planner", them: "✅ Its main strength", us: "❌" },
        { feature: "Instagram, Facebook", them: "✅", us: "❌" },
        { feature: "TikTok", them: "✅", us: "✅ Free" },
        { feature: "YouTube, LinkedIn", them: "Not listed", us: "✅ Free" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "Instagram is your main platform and the look of your feed matters.",
        "You edit photos with presets.",
      ]}
      weWin={[
        { title: "You post outside Instagram", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You run a community", desc: "Discord and Telegram are on the free plan." },
        { title: "You make video", desc: "Find clips in a long recording and add captions." },
      ]}
      faq={[
        { q: "How much is Preview App?", a: "Pro is $6.67 a month and Premium is $12.50, billed yearly." },
        { q: "Does Preview App support TikTok?", a: "Yes, its site lists a TikTok planner." },
        { q: "Does SocialMate post to Instagram?", a: "Not yet, so Preview is the better pick for that." },
      ]}
      closing={{ title: "Posting beyond Instagram?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
