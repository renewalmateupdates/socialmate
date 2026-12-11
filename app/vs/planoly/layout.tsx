import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Planoly (2026): Full Comparison',
  description: 'Planoly is Instagram-first, from $14 a month. SocialMate posts to TikTok, YouTube, LinkedIn, Discord, Telegram and more, free for 250 posts a month.',
  openGraph: {
    title:       'SocialMate vs Planoly (2026)',
    description: 'Planoly plans your Instagram grid. SocialMate posts to 8 other platforms, 7 of them free; Pro $8 adds X.',
    url:         'https://socialmate.studio/vs/planoly',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/planoly' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
