import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Highlightz (2026): Free Twitch Clipping Compared',
  description: 'Highlightz watches Twitch and Kick from its own servers and clips them. SocialMate clips recordings and live Twitch chats free, then posts to TikTok and Shorts.',
  openGraph: {
    title:       'SocialMate vs Highlightz (2026)',
    description: 'Two ways to clip a stream: always-on servers, or a free clip maker in your browser that also posts to TikTok.',
    url:         'https://socialmate.studio/vs/highlightz',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/highlightz' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
