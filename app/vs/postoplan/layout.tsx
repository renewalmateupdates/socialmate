import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Postoplan (2026) — Full Comparison',
  description: 'Postoplan charges $19/month for social scheduling with no Discord or Telegram. SocialMate gives you 8 platforms (7 free, X on Pro), 15+ AI tools, and autonomous content generation — starting free.',
  openGraph: {
    title:       'SocialMate vs Postoplan (2026)',
    description: 'Postoplan is $19/month with no Discord, Telegram, or Bluesky. SocialMate covers all 8 platforms with AI built in, 7 of them free.',
    url:         'https://socialmate.studio/vs/postoplan',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/postoplan' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
