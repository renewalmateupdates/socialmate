import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Talkwalker facts read on talkwalker.com, Dec 31, 2026. Re-check before changing a number.
export default function VsTalkwalkerPage() {
  return (
    <VsComparison
      competitor="Talkwalker"
      checked="Talkwalker facts checked against talkwalker.com on Dec 31, 2026."
      intro="Talkwalker is a social listening platform from Hootsuite, now called Lumen by Talkwalker. SocialMate is a scheduler. They do different jobs."
      them={{ title: "Listening at scale, now called Lumen", points: [
        "✅ Social listening and media monitoring",
        "✅ Part of Hootsuite",
        "❌ No prices on its pricing page",
        "❌ Not a post scheduler",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Price", them: "Not published; ask for a quote", us: `Free, or $${SM.proPrice}/mo Pro` },
        { feature: "How you start", them: "Ask for a demo", us: "✅ Sign up and post" },
        { feature: "Free plan", them: "Not listed", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "Made for", them: "Brands and agencies", us: "Creators and small teams" },
        { feature: "Social listening", them: "✅ Its main strength", us: "❌" },
        { feature: "Discord, Telegram, Bluesky, Mastodon", them: "Not listed", us: "✅ Free" },
      ]}
      theyWin={[
        "You track a brand across news and social media.",
        "You already use Hootsuite and want its listening tools.",
      ]}
      weWin={[
        { title: "You can start today", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
        { title: "You know the price", desc: `Pro is $${SM.proPrice} a month and Agency is $${SM.agencyPrice}.` },
        { title: "You make the posts yourself", desc: "AI writing tools and a clip maker are included." },
      ]}
      faq={[
        { q: "How much does Talkwalker cost?", a: "It doesn't publish prices. Its pricing page asks you to get in touch." },
        { q: "Is Talkwalker now Lumen?", a: "Yes. Its site says it is now Lumen by Talkwalker, as part of Hootsuite." },
        { q: "Can SocialMate replace Talkwalker?", a: "No. SocialMate schedules posts and watches a few competitor accounts. It doesn't listen across the web." },
      ]}
      closing={{ title: "Need to post, not listen?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
