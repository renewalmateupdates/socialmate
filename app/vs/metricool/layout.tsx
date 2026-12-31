import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Metricool (2026) — Full Comparison',
  description: 'Metricool\'s free plan allows 20 scheduled posts a month and has deeper analytics. SocialMate\'s allows 250 and adds Discord, Telegram and Mastodon.',
  openGraph: {
    title:       'SocialMate vs Metricool (2026)',
    description: 'Metricool\'s free plan: 20 posts a month, 1 brand, strong analytics. SocialMate\'s: 250 posts a month, with Discord, Telegram and Mastodon.',
    url:         'https://socialmate.studio/vs/metricool',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/metricool' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
