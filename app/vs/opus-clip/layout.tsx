import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs OpusClip (2026): Clips, Captions and Posting',
  description: 'OpusClip cuts long videos into clips with AI and auto-posts from $15/month. SocialMate makes clips free in your browser and schedules posts to 8 platforms, 7 of them free.',
  openGraph: {
    title:       'SocialMate vs OpusClip (2026)',
    description: 'OpusClip clips with AI. SocialMate has a free clip maker and schedules every kind of post.',
    url:         'https://socialmate.studio/vs/opus-clip',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/opus-clip' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
