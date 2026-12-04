import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Khoros (2026) — Full Comparison',
  description: 'Khoros is an enterprise community and social management platform at $500+/month. SocialMate gives creators and small teams 8 platforms (7 free, X on Pro), 15+ AI tools, and SOMA on Pro, starting free.',
  openGraph: {
    title:       'SocialMate vs Khoros (2026)',
    description: 'Khoros is enterprise-only at $500+/month. SocialMate covers 8 platforms with 15+ AI tools, and 7 of the platforms are free.',
    url:         'https://socialmate.studio/vs/khoros',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/khoros' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
