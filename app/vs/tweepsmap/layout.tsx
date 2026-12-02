import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Tweepsmap (2026) — Full Comparison',
  description: 'Tweepsmap costs $12+/month for X/Twitter analytics only — no scheduling. SocialMate schedules 7 platforms with analytics, all free except X.',
  openGraph: {
    title:       'SocialMate vs Tweepsmap (2026)',
    description: 'Tweepsmap is Twitter analytics only. SocialMate schedules 7 platforms and includes analytics, all free except X.',
    url:         'https://socialmate.studio/vs/tweepsmap',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/tweepsmap' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
