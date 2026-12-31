import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Hopper HQ (2026) — Full Comparison",
  description: "Hopper HQ costs $6 a month for each connected account, or $5 billed yearly. SocialMate is free on 7 platforms, and Pro is a flat $8 a month.",
  openGraph: {
    title:       "SocialMate vs Hopper HQ (2026)",
    description: "Hopper HQ costs $6 a month for each connected account, or $5 billed yearly. SocialMate is free on 7 platforms, and Pro is a flat $8 a month.",
    url:         'https://socialmate.studio/vs/hopper-hq',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/hopper-hq' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
