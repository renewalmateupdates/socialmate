import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Sked Social (2026) — Full Comparison",
  description: "Sked Social starts at $58 a month, billed yearly. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month with 5 seats.",
  openGraph: {
    title:       "SocialMate vs Sked Social (2026)",
    description: "Sked Social starts at $58 a month, billed yearly. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month with 5 seats.",
    url:         'https://socialmate.studio/vs/sked-social',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/sked-social' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
