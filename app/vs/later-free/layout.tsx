import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'Later Free Plan vs SocialMate: 5 Posts vs 250 a Month',
  description: "Later's free plan has limited scheduling and gives no number. SocialMate's free plan covers 7 platforms (X needs Pro) with 250 posts and 50 AI credits a month.",
  openGraph: {
    title:       'SocialMate vs Later Free Plan (2026)',
    description: "Later free plan: limited scheduling. SocialMate free plan: 7 platforms, 250 posts and 50 AI credits a month.",
    url:         'https://socialmate.studio/vs/later-free',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/later-free' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
