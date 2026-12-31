import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Agorapulse (2026) — Full Comparison",
  description: "Agorapulse costs $79 a month per user, billed yearly. SocialMate Pro is $8 a month with 5 seats, and the free plan covers 250 posts a month on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs Agorapulse (2026)",
    description: "Agorapulse costs $79 a month per user, billed yearly. SocialMate Pro is $8 a month with 5 seats, and the free plan covers 250 posts a month on 7 platforms.",
    url:         'https://socialmate.studio/vs/agorapulse',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/agorapulse' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
