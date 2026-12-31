import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Circleboom (2026) — Full Comparison',
  description: "Circleboom has strong tools for managing an X account and publishes to other networks. SocialMate is a scheduler with a free plan, Discord, Telegram and a clip maker.",
  openGraph: {
    title:       'SocialMate vs Circleboom (2026)',
    description: "Circleboom: X account tools. SocialMate: a free scheduler with Discord, Telegram and video tools.",
    url:         'https://socialmate.studio/vs/circleboom',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/circleboom' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
