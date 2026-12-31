import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Oktopost (2026) — Full Comparison",
  description: "Oktopost is for B2B marketing teams, on yearly plans sold by quote. SocialMate schedules to LinkedIn and 6 more platforms on its free plan.",
  openGraph: {
    title:       "SocialMate vs Oktopost (2026)",
    description: "Oktopost is for B2B marketing teams, on yearly plans sold by quote. SocialMate schedules to LinkedIn and 6 more platforms on its free plan.",
    url:         'https://socialmate.studio/vs/oktopost',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/oktopost' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
