import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Gain (2026) — Full Comparison',
  description: "Gain is an agency approval platform at $99/mo+. SocialMate's Agency plan is $29/mo with approval workflows, Discord/Telegram, 15 AI tools and SOMA.",
  openGraph: {
    title:       'SocialMate vs Gain (2026)',
    description: "Gain: $99/mo+ for client approvals, no Discord/Telegram/Bluesky, no AI content. SocialMate Agency: $29/mo — full approval workflows + 7 platforms + SOMA.",
    url:         'https://socialmate.studio/vs/gain-app',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/gain-app' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
