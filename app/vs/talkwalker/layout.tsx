import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Talkwalker (2026) — Full Comparison',
  description: 'Talkwalker charges $9,600+/year for social listening with no post scheduling. SocialMate gives you scheduling across 7 platforms (6 free, X on Pro), competitor tracking, and 15+ AI tools — starting free.',
  openGraph: {
    title:       'SocialMate vs Talkwalker (2026)',
    description: 'Talkwalker is $9,600+/year for listening only. SocialMate schedules, monitors, and creates content across 7 platforms, 6 of them free.',
    url:         'https://socialmate.studio/vs/talkwalker',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/talkwalker' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
