import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Onlypult (2026) — Full Comparison",
  description: "Onlypult has a small free plan and starts at $25 a month. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month.",
  openGraph: {
    title:       "SocialMate vs Onlypult (2026)",
    description: "Onlypult has a small free plan and starts at $25 a month. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month.",
    url:         'https://socialmate.studio/vs/onlypult',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/onlypult' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
