import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Fedica (2026) — Full Comparison',
  description: "Fedica has strong X analytics and posts to 15 networks. SocialMate's free plan has more room to schedule, plus Discord, writing tools and a clip maker.",
  openGraph: {
    title:       'SocialMate vs Fedica (2026)',
    description: "Fedica: X analytics and 15 networks, from $15 a month. SocialMate: 250 posts a month free, with Discord and video tools.",
    url:         'https://socialmate.studio/vs/fedica',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/fedica' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
