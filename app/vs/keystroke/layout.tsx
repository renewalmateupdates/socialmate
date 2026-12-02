import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Keystroke (2026) — Full Comparison',
  description: 'Keystroke is a $29/month LinkedIn-only scheduler with basic AI. SocialMate gives you 7 platforms (6 free, X on Pro), 15+ AI tools, and SOMA on Pro, starting free.',
  openGraph: {
    title:       'SocialMate vs Keystroke (2026)',
    description: 'Keystroke is $29/month for LinkedIn-only scheduling. SocialMate covers LinkedIn plus 6 more platforms — free to start.',
    url:         'https://socialmate.studio/vs/keystroke',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/keystroke' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
