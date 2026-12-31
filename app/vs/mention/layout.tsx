import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Mention (2026) — Full Comparison",
  description: "Mention tracks what people say about a brand and is retiring its publishing tools. SocialMate is a scheduler with a free plan on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs Mention (2026)",
    description: "Mention tracks what people say about a brand and is retiring its publishing tools. SocialMate is a scheduler with a free plan on 7 platforms.",
    url:         'https://socialmate.studio/vs/mention',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/mention' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
