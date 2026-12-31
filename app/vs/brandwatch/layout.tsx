import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Brandwatch (2026) — Full Comparison",
  description: "Brandwatch is a listening and publishing suite for big brands, sold by quote. SocialMate is a scheduler with a free plan on 7 platforms and an $8 Pro plan.",
  openGraph: {
    title:       "SocialMate vs Brandwatch (2026)",
    description: "Brandwatch is a listening and publishing suite for big brands, sold by quote. SocialMate is a scheduler with a free plan on 7 platforms and an $8 Pro plan.",
    url:         'https://socialmate.studio/vs/brandwatch',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/brandwatch' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
