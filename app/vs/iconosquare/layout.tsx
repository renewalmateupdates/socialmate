import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Iconosquare (2026) — Full Comparison",
  description: "Iconosquare is analytics first, with a free plan of 10 posts a month per profile. SocialMate is a scheduler with 250 free posts a month on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs Iconosquare (2026)",
    description: "Iconosquare is analytics first, with a free plan of 10 posts a month per profile. SocialMate is a scheduler with 250 free posts a month on 7 platforms.",
    url:         'https://socialmate.studio/vs/iconosquare',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/iconosquare' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
