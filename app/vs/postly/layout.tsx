import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Postly (2026) — Full Comparison',
  description: 'Postly costs $18/month with limited TikTok support. SocialMate schedules TikTok, YouTube, LinkedIn, Bluesky, Discord, Telegram, and more — free to start.',
  openGraph: {
    title:       'SocialMate vs Postly (2026)',
    description: 'Postly is $18/month with limited TikTok. SocialMate is free on 7 of its 8 platforms, TikTok and LinkedIn included.',
    url:         'https://socialmate.studio/vs/postly',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/postly' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
