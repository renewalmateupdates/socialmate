import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs FeedHive (2026) — Full Comparison",
  description: "FeedHive starts at $15 a month, billed yearly. SocialMate is free for 250 posts a month on 7 platforms, Discord and Telegram included.",
  openGraph: {
    title:       "SocialMate vs FeedHive (2026)",
    description: "FeedHive starts at $15 a month, billed yearly. SocialMate is free for 250 posts a month on 7 platforms, Discord and Telegram included.",
    url:         'https://socialmate.studio/vs/feedhive',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/feedhive' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
