import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Brand24 (2026) — Full Comparison',
  description: 'Brand24 charges $199/month for social monitoring only — no scheduling. SocialMate gives you scheduling across 8 platforms (7 free, X on Pro), 15+ AI tools, and monitoring features — starting free.',
  openGraph: {
    title:       'SocialMate vs Brand24 (2026)',
    description: 'Brand24 is $199/month for monitoring only. SocialMate schedules, monitors, and creates content across 8 platforms, 7 of them free.',
    url:         'https://socialmate.studio/vs/brand24',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/brand24' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
