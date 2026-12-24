import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Later (2026) — Full Comparison',
  description: "Later's paid plans start at $25 a month and its free plan has limited scheduling. SocialMate schedules to Discord, Bluesky, Telegram, Mastodon and more for free.",
  openGraph: {
    title:       'SocialMate vs Later (2026)',
    description: "Later: limited free scheduling, paid from $25/month. SocialMate: 7 platforms including Discord and Bluesky, 250 posts/month, free.",
    url:         'https://socialmate.studio/vs/later',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/later' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
