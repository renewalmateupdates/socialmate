import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Shield App (2026): Shield Was Offline",
  description: "Shield App is known for LinkedIn analytics, and its site was offline when we checked on December 31, 2026. SocialMate schedules LinkedIn posts for free.",
  openGraph: {
    title:       'SocialMate vs Shield App (2026)',
    description: "Shield App is known for LinkedIn analytics, and its site was offline when we checked on December 31, 2026. SocialMate schedules LinkedIn posts for free.",
    url:         'https://socialmate.studio/vs/shield-app',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/shield-app' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
