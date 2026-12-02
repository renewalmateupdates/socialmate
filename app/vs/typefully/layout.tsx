import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Typefully (2026) — Full Comparison',
  description: 'Typefully starts at $12.50/month and focuses on X/Twitter threads and LinkedIn. SocialMate starts at $0 on 6 platforms (X needs Pro), with 15+ AI tools.',
  openGraph: {
    title:       'SocialMate vs Typefully (2026)',
    description: 'Typefully charges $12.50–$29/month and is thread-focused. SocialMate is free on 6 platforms (X needs Pro), with 15+ AI tools.',
    url:         'https://socialmate.studio/vs/typefully',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/typefully' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
