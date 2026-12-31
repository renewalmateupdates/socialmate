import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs NapoleonCat (2026) — Full Comparison",
  description: "NapoleonCat starts at $79 a month billed yearly and is built for moderating comments. SocialMate is a scheduler with a free plan on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs NapoleonCat (2026)",
    description: "NapoleonCat starts at $79 a month billed yearly and is built for moderating comments. SocialMate is a scheduler with a free plan on 7 platforms.",
    url:         'https://socialmate.studio/vs/napoleon-cat',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/napoleon-cat' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
