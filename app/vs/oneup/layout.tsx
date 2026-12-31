import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs OneUp (2026) — Full Comparison',
  description: "OneUp posts to 12 networks and is strong on repeating posts, with a 7-day trial. SocialMate has a free plan, posts to Telegram and Mastodon, and includes a clip maker.",
  openGraph: {
    title:       'SocialMate vs OneUp (2026)',
    description: "OneUp: 12 networks and a 7-day trial. SocialMate: a free plan, Telegram, Mastodon and video tools.",
    url:         'https://socialmate.studio/vs/oneup',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/oneup' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
