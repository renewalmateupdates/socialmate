import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Preview App (2026) — Full Comparison",
  description: "Preview is an Instagram planner that also handles TikTok and Facebook. SocialMate is a free scheduler for 7 platforms, Discord and Telegram included.",
  openGraph: {
    title:       "SocialMate vs Preview App (2026)",
    description: "Preview is an Instagram planner that also handles TikTok and Facebook. SocialMate is a free scheduler for 7 platforms, Discord and Telegram included.",
    url:         'https://socialmate.studio/vs/preview-app',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/preview-app' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
