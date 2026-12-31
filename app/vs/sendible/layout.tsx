import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Sendible (2026) — Full Comparison',
  description: 'Sendible starts at $35/mo for 6 profiles with no free plan. SocialMate is free forever for 250 posts a month, with 15+ AI tools included.',
  openGraph: {
    title:       'SocialMate vs Sendible (2026)',
    description: 'Sendible charges $35/mo for 6 profiles. SocialMate is free — no credit card, and 250 posts a month on 7 platforms.',
    url:         'https://socialmate.studio/vs/sendible',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/sendible' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
