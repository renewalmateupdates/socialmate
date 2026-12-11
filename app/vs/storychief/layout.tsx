import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs StoryChief (2026) — Full Comparison',
  description: 'StoryChief costs $99 a month and doesn\'t post to Discord or Telegram. SocialMate schedules to 8 platforms (7 free, X on Pro) with AI tools, starting free.',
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
