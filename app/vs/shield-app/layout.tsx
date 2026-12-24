import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Shield App (2026) — Full Comparison',
  description: 'Shield App is LinkedIn analytics only — no scheduling. SocialMate schedules LinkedIn posts free, with AI tools and 7 more platforms. How they fit together.',
  openGraph: {
    title:       'SocialMate vs Shield App (2026)',
    description: 'Shield App tracks LinkedIn analytics but can\'t schedule posts. SocialMate schedules LinkedIn and 7 more platforms, 7 of the 8 free.',
    url:         'https://socialmate.studio/vs/shield-app',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/shield-app' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
