import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Zoho Social (2026) — Full Comparison",
  description: "Zoho Social has a free plan and starts at $10 a month billed yearly. SocialMate adds Discord and Telegram, more seats, and a free clip maker.",
  openGraph: {
    title:       "SocialMate vs Zoho Social (2026)",
    description: "Zoho Social has a free plan and starts at $10 a month billed yearly. SocialMate adds Discord and Telegram, more seats, and a free clip maker.",
    url:         'https://socialmate.studio/vs/zoho-social',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/zoho-social' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
