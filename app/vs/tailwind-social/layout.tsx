import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Tailwind App (2026) — Full Comparison',
  description: 'Tailwind starts at $12.99 a month and focuses on Pinterest and Instagram. SocialMate schedules to Discord, Telegram, Bluesky, TikTok and more, free.',
  openGraph: {
    title:       'SocialMate vs Tailwind App (2026)',
    description: 'Tailwind App is a Pinterest-focused scheduler with no free auto-publish plan. SocialMate is free forever on 7 platforms (X needs Pro), with 15+ AI tools.',
    url:         'https://socialmate.studio/vs/tailwind-social',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/tailwind-social' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
