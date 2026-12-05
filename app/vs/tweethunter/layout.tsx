import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs TweetHunter (2026) — Full Comparison',
  description: 'TweetHunter costs $49/month for X/Twitter-only scheduling. SocialMate schedules X on Pro, plus LinkedIn, TikTok, YouTube, Bluesky, Discord, Telegram, and Mastodon free.',
  openGraph: {
    title:       'SocialMate vs TweetHunter (2026)',
    description: 'TweetHunter is $49/month for X/Twitter alone. SocialMate covers 8 platforms including X and LinkedIn; X is on Pro and the other 7 are free.',
    url:         'https://socialmate.studio/vs/tweethunter',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/tweethunter' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
