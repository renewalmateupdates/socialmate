import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs SocialOomph (2026) — Full Comparison',
  description: 'SocialOomph starts at $15/month with no TikTok or LinkedIn support. SocialMate covers 8 platforms including TikTok and LinkedIn, all free except X.',
  openGraph: {
    title:       'SocialMate vs SocialOomph (2026)',
    description: 'SocialOomph is an old-school scheduler at $15+/month. SocialMate is modern and covers 8 platforms, 7 of them free.',
    url:         'https://socialmate.studio/vs/socialoomph',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/socialoomph' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
