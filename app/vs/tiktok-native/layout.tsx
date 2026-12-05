import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs TikTok's Native Scheduler (2026) — Full Comparison",
  description: "TikTok's native scheduler only posts to TikTok. SocialMate schedules TikTok plus 7 other platforms — YouTube, Discord, LinkedIn, Bluesky and more — with AI tools and analytics. Free.",
  openGraph: {
    title:       "SocialMate vs TikTok's Native Scheduler (2026)",
    description: "TikTok's own scheduler is TikTok-only. SocialMate schedules TikTok alongside YouTube, LinkedIn, Discord, Telegram, Bluesky, Mastodon, and X — all from one dashboard. Free on all but X.",
    url:         'https://socialmate.studio/vs/tiktok-native',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/tiktok-native' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
