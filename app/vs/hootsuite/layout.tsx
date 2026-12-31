import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Hootsuite (2026) — Full Comparison',
  description: 'Hootsuite starts at $69/month billed yearly. SocialMate starts at $0. See the full feature comparison and decide for yourself.',
  openGraph: {
    title:       'SocialMate vs Hootsuite (2026)',
    description: 'Hootsuite charges $69 to $399 per user a month. SocialMate is free on 7 platforms (X needs Pro), with 15+ AI tools.',
    url:         'https://socialmate.studio/vs/hootsuite',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/hootsuite' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
