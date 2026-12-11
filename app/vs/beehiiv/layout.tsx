import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs beehiiv (2026) — Full Comparison',
  description: "beehiiv is a newsletter platform from $42 a month. SocialMate is a social media scheduler for 8 platforms, free on 7 (X needs Pro). Here's how they differ.",
  openGraph: {
    title:       'SocialMate vs beehiiv (2026)',
    description: "beehiiv = newsletter platform, $42+/month. SocialMate = social scheduler, 8 platforms (7 free), 15+ AI tools.",
    url:         'https://socialmate.studio/vs/beehiiv',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/beehiiv' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
