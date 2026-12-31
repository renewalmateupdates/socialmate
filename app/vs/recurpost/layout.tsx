import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs RecurPost (2026) — Full Comparison",
  description: "RecurPost starts at $9 a month for 2 accounts and has no free plan. SocialMate repeats your best posts on the free plan, across 7 platforms.",
  openGraph: {
    title:       "SocialMate vs RecurPost (2026)",
    description: "RecurPost starts at $9 a month for 2 accounts and has no free plan. SocialMate repeats your best posts on the free plan, across 7 platforms.",
    url:         'https://socialmate.studio/vs/recurpost',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/recurpost' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
