import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Plann (2026) — Full Comparison',
  description: "Plann is an Instagram-centric visual planner at $13/mo+. SocialMate covers 8 platforms including Discord and Telegram, has 15 AI tools, SOMA autonomous content on Pro, and a $0 free plan on 7 platforms.",
  openGraph: {
    title:       'SocialMate vs Plann (2026)',
    description: "Plann is built for Instagram feeds. SocialMate is a full Creator OS: Discord, Telegram, Bluesky, TikTok, YouTube and 15 AI tools from $0, and SOMA on Pro.",
    url:         'https://socialmate.studio/vs/plann',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/plann' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
