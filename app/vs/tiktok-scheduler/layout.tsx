import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs TikTok Native Scheduler (2026) — Full Comparison',
  description: "TikTok's built-in scheduler only posts to TikTok. SocialMate schedules TikTok plus 7 other platforms — YouTube, Discord, LinkedIn, Bluesky, Telegram, Mastodon, X — all free except X.",
  openGraph: {
    title:       'SocialMate vs TikTok Scheduler (2026)',
    description: "TikTok native scheduler = TikTok only. SocialMate = TikTok + 7 more platforms + 15 AI tools. Free.",
    url:         'https://socialmate.studio/vs/tiktok-scheduler',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/tiktok-scheduler' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
