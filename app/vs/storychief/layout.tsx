import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs StoryChief (2026) — Full Comparison',
  description: 'StoryChief charges $99/month for content marketing with no Discord or Telegram support. SocialMate gives you 8 platforms (7 free, X on Pro), 15+ AI tools, and autonomous content generation — starting free.',
  openGraph: {
    title:       'SocialMate vs StoryChief (2026)',
    description: 'StoryChief is $99/month for content marketing. SocialMate covers 8 platforms including Discord and Telegram, all free except X.',
    url:         'https://socialmate.studio/vs/storychief',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/storychief' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
