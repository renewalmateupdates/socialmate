import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs OneUp (2026) — Full Comparison',
  description: 'OneUp charges $18/month for social scheduling with limited AI and no Discord or Telegram. SocialMate gives you 8 platforms (7 free, X on Pro), 15+ AI tools, and SOMA on Pro, starting free.',
  openGraph: {
    title:       'SocialMate vs OneUp (2026)',
    description: 'OneUp is $18/month with limited AI. SocialMate is free on 7 of its 8 platforms, with 15+ AI tools built in.',
    url:         'https://socialmate.studio/vs/oneup',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/oneup' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
