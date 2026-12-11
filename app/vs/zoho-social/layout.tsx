import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Zoho Social (2026) — Full Comparison',
  description: 'Zoho Social has no free plan and starts at $15 a month. SocialMate is free on 7 platforms (X needs Pro), with AI tools and no Zoho account needed.',
  openGraph: {
    title:       'SocialMate vs Zoho Social (2026)',
    description: 'Zoho Social is a Zoho ecosystem add-on with no free plan. SocialMate is free forever — no Zoho required, no trial countdown, 7 platforms included (X needs Pro).',
    url:         'https://socialmate.studio/vs/zoho-social',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/zoho-social' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
