import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Ripl (2026) — Full Comparison',
  description: "Ripl is a video/animated post tool for small businesses at $15/mo. SocialMate covers 8 platforms, has 15 AI tools, SOMA autonomous content on Pro and a free plan on 7 platforms.",
  openGraph: {
    title:       'SocialMate vs Ripl (2026)',
    description: "Ripl: $15/mo, video animations, limited platforms. SocialMate: $8/mo — 8 platforms, 15 AI tools, SOMA, free plan on 7 platforms.",
    url:         'https://socialmate.studio/vs/ripl',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/ripl' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
