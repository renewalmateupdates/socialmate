import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Unum (2026) — Full Comparison',
  description: "Unum is an Instagram visual planner at $8/mo. SocialMate covers 7 platforms including Discord and Telegram, has 15 AI tools, SOMA autonomous content on Pro and a free plan on 6 platforms.",
  openGraph: {
    title:       'SocialMate vs Unum (2026)',
    description: "Unum: $8/mo, Instagram/TikTok/X only, no SOMA or AI content system. SocialMate: free on 6 of 7 platforms, 15 AI tools, SOMA on Pro, full Creator OS.",
    url:         'https://socialmate.studio/vs/unum',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/unum' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
