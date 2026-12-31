import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Postcron (2026) — Full Comparison",
  description: "Postcron has a free plan with 10 pending posts, and starts at $12 a month billed yearly. SocialMate is free for 250 posts a month on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs Postcron (2026)",
    description: "Postcron has a free plan with 10 pending posts, and starts at $12 a month billed yearly. SocialMate is free for 250 posts a month on 7 platforms.",
    url:         'https://socialmate.studio/vs/postcron',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/postcron' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
