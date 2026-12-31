import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Postly (2026) — Full Comparison',
  description: "Postly puts social posting, messaging and email in one product. SocialMate is simpler: a free plan with 250 posts a month, and Pro at $8 a month.",
  openGraph: {
    title:       'SocialMate vs Postly (2026)',
    description: "Postly: social, messaging and email together. SocialMate: simple scheduling with a free plan, $8 a month for Pro.",
    url:         'https://socialmate.studio/vs/postly',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/postly' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
