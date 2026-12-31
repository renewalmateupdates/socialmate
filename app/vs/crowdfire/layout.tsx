import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Crowdfire (2026) — Full Comparison",
  description: "Crowdfire's site says it is becoming a media platform and no longer shows its scheduler. Here is what SocialMate does instead, free on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs Crowdfire (2026)",
    description: "Crowdfire's site says it is becoming a media platform and no longer shows its scheduler. Here is what SocialMate does instead, free on 7 platforms.",
    url:         'https://socialmate.studio/vs/crowdfire',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/crowdfire' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
