import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Supergrow (2026): LinkedIn Plus 7 Platforms',
  description: 'Supergrow is a LinkedIn-only AI tool at $39/month after a 7-day trial. SocialMate schedules LinkedIn, X, TikTok, YouTube, Bluesky, Mastodon, Discord and Telegram, free to start, Pro $8.',
  openGraph: {
    title:       'SocialMate vs Supergrow (2026)',
    description: 'LinkedIn-only at $39/month, or 8 platforms with 7 of them free.',
    url:         'https://socialmate.studio/vs/supergrow',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/supergrow' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
