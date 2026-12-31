import VsComparison from '@/components/vs/VsComparison'
import { SM, SM_POINTS } from '@/lib/vs-facts'

// SocialOomph facts read on socialoomph.com, Dec 31, 2026. Re-check before changing a number.
export default function VsSocialOomphPage() {
  return (
    <VsComparison
      competitor="SocialOomph"
      checked="SocialOomph facts checked against socialoomph.com on Dec 31, 2026."
      intro="SocialOomph has shut down after 17 years, by the notice on its own site. If you need somewhere to move your scheduled posts, here is what SocialMate does."
      them={{ title: "Shut down", points: [
        "✅ Ran for 17 years",
        "❌ Its site says the service is permanently shut down",
      ] }}
      us={{ title: "A scheduler with a free plan", points: SM_POINTS }}
      rows={[
        { feature: "Status", them: "Permanently shut down", us: "✅ Running" },
        { feature: "Posts that repeat", them: "It was known for this", us: "✅ Evergreen recycling, free" },
        { feature: "Bulk scheduling", them: "Gone with the service", us: "✅ Free, from a spreadsheet" },
        { feature: "RSS feeds", them: "Gone with the service", us: "✅ Free" },
        { feature: "Free plan", them: "None", us: `✅ ${SM.freePosts} posts a month` },
        { feature: "X", them: "None", us: `✅ Pro, $${SM.proPrice}/mo` },
      ]}
      theyWin={[
        "Nothing to pick now that it has closed. If you need Facebook, Instagram or Reddit, look at a tool that posts there, because SocialMate doesn't.",
      ]}
      weWin={[
        { title: "Recycle your best posts", desc: "Mark a post evergreen and SocialMate shares it again on its own. It's free." },
        { title: "Move your list in one go", desc: "Upload a spreadsheet of posts to schedule them together." },
        { title: "Free to start", desc: `${SM.freePosts} posts a month on 7 platforms, with no card. X needs Pro.` },
      ]}
      faq={[
        { q: "Did SocialOomph shut down?", a: "Yes. Its site says that after 17 years it permanently shut down the service. We read the notice on Dec 31, 2026." },
        { q: "What is a good SocialOomph alternative?", a: `If you used it for repeating posts, bulk uploads or RSS, SocialMate does all three on the free plan. X needs Pro at $${SM.proPrice} a month.` },
        { q: "Does SocialMate post to Facebook or Reddit?", a: "No, not today." },
      ]}
      closing={{ title: "Moving from SocialOomph?", body: `SocialMate is free for ${SM.freePosts} posts a month on 7 platforms, repeating posts included.` }}
    />
  )
}
