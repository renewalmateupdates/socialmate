import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Taplio (2026) — Full Comparison',
  description: 'Taplio costs $39 a month and up for LinkedIn-only scheduling. SocialMate schedules LinkedIn, Bluesky, TikTok, YouTube, Discord, Telegram, and Mastodon free, and X on Pro.',
  openGraph: {
    title:       'SocialMate vs Taplio (2026)',
    description: 'Taplio is $39/month for LinkedIn alone. SocialMate covers 8 platforms including LinkedIn, all free except X.',
    url:         'https://socialmate.studio/vs/taplio',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/taplio' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
