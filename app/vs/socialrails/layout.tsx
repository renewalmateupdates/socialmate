import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs SocialRails (2026) — Full Comparison',
  description: 'SocialRails starts at $29 a month with no free plan and no Discord or Telegram. SocialMate is free on 7 platforms, Discord and Telegram included.',
  openGraph: {
    title:       'SocialMate vs SocialRails (2026)',
    description: '$29/month minimum for a tool that still skips Discord and Telegram. SocialMate is free forever with more platforms and more tools.',
    url:         'https://socialmate.studio/vs/socialrails',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/socialrails' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
