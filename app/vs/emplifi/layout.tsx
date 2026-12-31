import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Emplifi (2026) — Full Comparison",
  description: "Emplifi starts at $1,249 a month and is built for large teams. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month.",
  openGraph: {
    title:       "SocialMate vs Emplifi (2026)",
    description: "Emplifi starts at $1,249 a month and is built for large teams. SocialMate is free for 250 posts a month on 7 platforms, and Pro is $8 a month.",
    url:         'https://socialmate.studio/vs/emplifi',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/emplifi' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
