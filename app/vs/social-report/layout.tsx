import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Social Report (2026) — Full Comparison',
  description: 'Social Report charges $49/month for social scheduling and analytics with no Discord or Telegram. SocialMate gives you 8 platforms (7 free, X on Pro), 15+ AI tools, and SOMA on Pro, starting free.',
  openGraph: {
    title:       'SocialMate vs Social Report (2026)',
    description: 'Social Report is $49/month with no Discord, Telegram, or Bluesky. SocialMate covers 8 platforms with AI built in, 7 of them free.',
    url:         'https://socialmate.studio/vs/social-report',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/social-report' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
