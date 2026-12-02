import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Crowdfire (2026) — Full Comparison',
  description: 'Crowdfire free plan allows only 1 social account and 10 scheduled posts per month. Plus plan is $7.48/month and still very limited. No Discord/Telegram/Mastodon support. SocialMate is free forever.',
  openGraph: {
    title:       'SocialMate vs Crowdfire (2026)',
    description: 'Crowdfire free plan caps at 10 posts/month across 1 account. SocialMate is free forever with 250 posts a month, 6 platforms (X needs Pro), and 15+ AI tools.',
    url:         'https://socialmate.studio/vs/crowdfire',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/crowdfire' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
