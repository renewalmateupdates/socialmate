import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Hopper HQ (2026) — Full Comparison',
  description: 'Hopper HQ starts at $19/month for 1 social set. SocialMate starts at $0. See the full feature and pricing comparison.',
  openGraph: {
    title:       'SocialMate vs Hopper HQ (2026)',
    description: 'Hopper HQ charges $19+/month per social set. SocialMate is free on 7 platforms (X needs Pro), with 15+ AI tools.',
    url:         'https://socialmate.studio/vs/hopper-hq',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/hopper-hq' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
