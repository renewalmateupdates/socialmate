import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs SocialOomph (2026) — Full Comparison",
  description: "SocialOomph has permanently shut down after 17 years. SocialMate has repeating posts, bulk uploads and RSS on the free plan, for 7 platforms.",
  openGraph: {
    title:       "SocialMate vs SocialOomph (2026)",
    description: "SocialOomph has permanently shut down after 17 years. SocialMate has repeating posts, bulk uploads and RSS on the free plan, for 7 platforms.",
    url:         'https://socialmate.studio/vs/socialoomph',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/socialoomph' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
