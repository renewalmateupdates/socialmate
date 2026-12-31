import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Ripl (2026): Prices and Features",
  description: "Ripl is $12.99 a month, or $19.99 with scheduling. SocialMate schedules 250 posts a month free on 7 platforms, with no card.",
  openGraph: {
    title:       'SocialMate vs Ripl (2026)',
    description: "Ripl is $12.99 a month, or $19.99 with scheduling. SocialMate schedules 250 posts a month free on 7 platforms, with no card.",
    url:         'https://socialmate.studio/vs/ripl',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/ripl' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
