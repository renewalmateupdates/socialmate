import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Sprout Social (2026) — Full Comparison',
  description: "Sprout Social is priced per seat, from $79 a month billed yearly, and suits marketing teams. SocialMate is free to start, and Pro is $8 a month with 5 seats included.",
  openGraph: {
    title:       'SocialMate vs Sprout Social (2026)',
    description: "Sprout Social: from $79 a seat each month, with deep reporting. SocialMate: free to start, $8 a month for Pro.",
    url:         'https://socialmate.studio/vs/sprout-social',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/sprout-social' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
