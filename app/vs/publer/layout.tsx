import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Publer (2026): What $5 a Month Covers',
  description: 'Publer\'s $5 plan covers one social account, and seven cost $28. SocialMate\'s free plan has 250 posts a month on 7 platforms. Pro is $8 in total.',
  openGraph: {
    title:       'SocialMate vs Publer (2026)',
    description: 'Publer\'s $5 plan covers one account, and seven cost $28. SocialMate is free on 7 platforms, or $8 in total for Pro.',
    url:         'https://socialmate.studio/vs/publer',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/publer' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
