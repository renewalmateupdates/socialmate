import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Talkwalker (2026) — Full Comparison',
  description: 'Talkwalker costs $9,600+ a year for social listening, with no scheduling. SocialMate schedules to 8 platforms (7 free, X on Pro), with AI tools, free.',
  openGraph: {
    title:       'SocialMate vs Talkwalker (2026)',
    description: 'Talkwalker is $9,600+/year for listening only. SocialMate schedules, monitors, and creates content across 8 platforms, 7 of them free.',
    url:         'https://socialmate.studio/vs/talkwalker',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/talkwalker' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
