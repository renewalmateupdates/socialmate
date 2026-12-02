import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Audiense (2026) — Full Comparison',
  description: 'Audiense costs $79+/month for Twitter audience analytics — no scheduling. SocialMate schedules 7 platforms with analytics included, 6 of them free.',
  openGraph: {
    title:       'SocialMate vs Audiense (2026)',
    description: 'Audiense is $79+/month for audience insights only. SocialMate schedules + analyzes 7 platforms, 6 of them free.',
    url:         'https://socialmate.studio/vs/audiense',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/audiense' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
