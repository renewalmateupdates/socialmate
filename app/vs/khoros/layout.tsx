import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Khoros (2026) — Full Comparison",
  description: "Khoros runs communities and social care for large companies, sold by quote. SocialMate is a scheduler with a free plan on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs Khoros (2026)",
    description: "Khoros runs communities and social care for large companies, sold by quote. SocialMate is a scheduler with a free plan on 7 platforms.",
    url:         'https://socialmate.studio/vs/khoros',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/khoros' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
