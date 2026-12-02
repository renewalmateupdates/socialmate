import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Social Champ (2026) — Full Comparison',
  description: "Social Champ starts at $29/mo with no Discord, Telegram, or Bluesky. SocialMate is $8/mo with 7 platforms, 15 AI tools, SOMA autonomous content, and a free plan on 6 platforms.",
  openGraph: {
    title:       'SocialMate vs Social Champ (2026)',
    description: "Social Champ: $29/mo, no Discord/Telegram/Bluesky. SocialMate: $8/mo — 7 platforms, 15 AI tools, SOMA, free plan on 6 platforms.",
    url:         'https://socialmate.studio/vs/social-champ',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/social-champ' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
