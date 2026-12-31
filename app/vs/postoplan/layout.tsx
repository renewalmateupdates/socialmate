import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Postoplan (2026): Postoplan Was Offline",
  description: "Postoplan's site was offline when we checked on December 31, 2026. SocialMate schedules 250 posts a month free on 7 platforms, with no card.",
  openGraph: {
    title:       'SocialMate vs Postoplan (2026)',
    description: "Postoplan's site was offline when we checked on December 31, 2026. SocialMate schedules 250 posts a month free on 7 platforms, with no card.",
    url:         'https://socialmate.studio/vs/postoplan',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/postoplan' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
