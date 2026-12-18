import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'Crowdfire Alternative: 250 Free Posts a Month, TikTok Too',
  description: "Crowdfire's free plan allows 1 account and 10 scheduled posts a month. SocialMate is free for 250 posts a month, with TikTok, Discord, Telegram and Mastodon.",
  openGraph: {
    title:       'SocialMate vs Crowdfire (2026)',
    description: 'Crowdfire free plan caps at 10 posts/month across 1 account. SocialMate is free forever with 250 posts a month, 7 platforms (X needs Pro), and 15+ AI tools.',
    url:         'https://socialmate.studio/vs/crowdfire',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/crowdfire' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
