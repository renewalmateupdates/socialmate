import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs MeetEdgar (2026) — Full Comparison',
  description: 'MeetEdgar starts at $29.99/month with no free plan. SocialMate has evergreen recycling free, supports Bluesky/Discord/Telegram/Mastodon, and costs $0 to start.',
  openGraph: {
    title:       'SocialMate vs MeetEdgar (2026)',
    description: 'MeetEdgar charges $29.99/month and skips Bluesky, Discord, Telegram, and Mastodon. SocialMate does evergreen recycling free on 6 platforms (X needs Pro).',
    url:         'https://socialmate.studio/vs/meetedgar',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/meetedgar' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
