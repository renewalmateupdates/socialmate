import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Planoly (2026): Full Comparison',
  description: 'Planoly is Instagram-first, from $14/month, with a 10-upload free plan in its app. SocialMate posts to TikTok, YouTube, LinkedIn, X, Bluesky, Discord, Telegram and Mastodon, free for 250 posts a month on all but X.',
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
