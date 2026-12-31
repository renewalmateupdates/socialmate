import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// Zoho Social facts read on zoho.com, Dec 31, 2026. Re-check before changing a number.
export default function VsZohoSocialPage() {
  return (
    <VsComparison
      competitor="Zoho Social"
      checked="Zoho Social facts checked against zoho.com on Dec 31, 2026."
      intro="Zoho Social is a solid scheduler that works best with Zoho CRM, and it has a free plan. SocialMate stands on its own, and posts to Discord and Telegram too."
      them={{ title: "Best with Zoho CRM", points: [
        "✅ Free plan: 1 brand, 6 channels, 1 user",
        "✅ Standard is $10 a month billed yearly",
        "✅ Connects to Zoho CRM on Premium",
        "❌ Discord isn't listed, and Telegram is for business messages",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Free plan", them: "1 brand, 6 channels, 1 user", us: `✅ ${SM.freePosts} posts a month, ${SM.freeSeats} seats` },
        { feature: "Cheapest paid plan", them: "Standard $10/mo billed yearly, 1 user", us: `Pro $${SM.proPrice}/mo, ${SM.proSeats} seats` },
        { feature: "Three people", them: "Premium $40/mo billed yearly", us: `Pro $${SM.proPrice}/mo` },
        { feature: "Bluesky, Mastodon", them: "✅", us: "✅ Free" },
        { feature: "Discord", them: "Not listed", us: "✅ Free" },
        { feature: "Telegram", them: "Business messages", us: "✅ Channels, free" },
        { feature: "Instagram, Facebook, Pinterest", them: "✅", us: "❌" },
        { feature: "CRM connection", them: "✅ Zoho CRM", us: "❌" },
      ]}
      theyWin={[
        "You already use Zoho CRM or Zoho Desk.",
        "You post to Instagram, Facebook or Google Business.",
      ]}
      weWin={[
        { title: "More than one person", desc: `${SM.freeSeats} seats are free, and Pro has ${SM.proSeats}.` },
        { title: "Community platforms", desc: "Post to Discord servers and Telegram channels." },
        { title: "Video", desc: "A clip maker with captions is included free." },
      ]}
      faq={[
        { q: "Does Zoho Social have a free plan?", a: "Yes: 1 brand with 6 channels and 1 user." },
        { q: "How much is Zoho Social?", a: "Billed yearly, Standard is $10 a month, Professional is $30 and Premium is $40 with 3 team members." },
        { q: "Do I need other Zoho products?", a: "No, but the CRM connection is the main reason to pick it over other schedulers." },
      ]}
      closing={{ title: "Not using Zoho already?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms.` }}
    />
  )
}
