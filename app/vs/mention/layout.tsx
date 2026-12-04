import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Mention (2026) — Full Comparison',
  description: 'Mention charges $41/month for social listening with no post scheduling. SocialMate gives you scheduling across 8 platforms (7 free, X on Pro), competitor tracking, and AI tools — starting free.',
  openGraph: {
    title:       'SocialMate vs Mention (2026)',
    description: 'Mention is $41/month for listening only. SocialMate schedules, monitors, and creates content across 8 platforms, 7 of them free.',
    url:         'https://socialmate.studio/vs/mention',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/mention' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
