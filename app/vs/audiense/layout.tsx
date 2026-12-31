import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Audiense (2026) — Full Comparison",
  description: "Audiense is an audience research tool. SocialMate is a scheduler for 8 platforms, 7 of them on the free plan, with AI writing tools included.",
  openGraph: {
    title:       "SocialMate vs Audiense (2026)",
    description: "Audiense is an audience research tool. SocialMate is a scheduler for 8 platforms, 7 of them on the free plan, with AI writing tools included.",
    url:         'https://socialmate.studio/vs/audiense',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/audiense' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
