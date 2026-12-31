import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Hypefury (2026) — Full Comparison',
  description: 'Hypefury starts at $6/month per platform and focuses on X/Twitter and LinkedIn. SocialMate starts at $0 on 7 platforms, and X is on Pro. See the full comparison.',
  openGraph: {
    title:       'SocialMate vs Hypefury (2026)',
    description: 'Hypefury charges $6/month per platform, or $19 for Creator, and is X/Twitter-focused. SocialMate is free on 7 platforms (X needs Pro), with 15+ AI tools.',
    url:         'https://socialmate.studio/vs/hypefury',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/hypefury' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
