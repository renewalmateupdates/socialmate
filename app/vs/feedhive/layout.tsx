import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs FeedHive (2026) — Full Comparison',
  description: 'FeedHive starts at $19/month with limited platform support and no Discord, Telegram, or Bluesky. SocialMate is free forever on 7 platforms (X needs Pro), with 15+ AI tools and SOMA built in.',
  openGraph: {
    title:       'SocialMate vs FeedHive (2026)',
    description: 'FeedHive charges $19/month with AI features but misses Discord, Telegram, Bluesky, and TikTok. SocialMate covers 8 platforms (7 free, X on Pro) with 15+ AI tools — starting free.',
    url:         'https://socialmate.studio/vs/feedhive',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/feedhive' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
