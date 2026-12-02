import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Postcron (2026) — Full Comparison',
  description: 'Postcron starts at $8/month for basic scheduling. SocialMate starts at $0 on 6 platforms (X needs Pro), with 15+ AI tools. See the full comparison.',
  openGraph: {
    title:       'SocialMate vs Postcron (2026)',
    description: 'Postcron charges $8–$79/month. SocialMate is free on 6 platforms (X needs Pro), with 15+ AI tools.',
    url:         'https://socialmate.studio/vs/postcron',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/postcron' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
