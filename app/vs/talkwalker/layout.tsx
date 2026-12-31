import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Talkwalker (2026) — Full Comparison",
  description: "Talkwalker, now Lumen, is a social listening platform sold by quote. SocialMate is a scheduler with a free plan on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs Talkwalker (2026)",
    description: "Talkwalker, now Lumen, is a social listening platform sold by quote. SocialMate is a scheduler with a free plan on 7 platforms.",
    url:         'https://socialmate.studio/vs/talkwalker',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/talkwalker' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
