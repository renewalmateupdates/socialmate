import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Sprinklr (2026) — Full Comparison",
  description: "Sprinklr is built for very large companies and sold through a demo. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month.",
  openGraph: {
    title:       "SocialMate vs Sprinklr (2026)",
    description: "Sprinklr is built for very large companies and sold through a demo. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month.",
    url:         'https://socialmate.studio/vs/sprinklr',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/sprinklr' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
