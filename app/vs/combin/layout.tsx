import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Combin (2026) — Full Comparison',
  description: 'Combin is an Instagram-only growth tool at $15/month with no scheduling. SocialMate gives you scheduling across 8 platforms (7 free, X on Pro) plus AI tools — starting free.',
  openGraph: {
    title:       'SocialMate vs Combin (2026)',
    description: 'Combin is Instagram-only with no scheduling at $15/month. SocialMate schedules to 8 platforms (7 free, X on Pro) with 15+ AI tools — free to start.',
    url:         'https://socialmate.studio/vs/combin',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/combin' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
