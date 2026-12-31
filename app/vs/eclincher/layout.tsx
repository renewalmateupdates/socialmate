import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs eClincher (2026) — Full Comparison",
  description: "eClincher starts at $149 a month for its social media plan. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month.",
  openGraph: {
    title:       "SocialMate vs eClincher (2026)",
    description: "eClincher starts at $149 a month for its social media plan. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month.",
    url:         'https://socialmate.studio/vs/eclincher',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/eclincher' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
