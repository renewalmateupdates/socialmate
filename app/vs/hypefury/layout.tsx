import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Hypefury (2026): Prices and Features',
  description: 'Hypefury is $6 a month for each platform, or $19 for all 7, and X bills you separately. SocialMate is free on 7 platforms, and $8 a month in total with X.',
  openGraph: {
    title:       'SocialMate vs Hypefury (2026)',
    description: 'Hypefury is $6 a month for each platform, or $19 for all 7. SocialMate is free on 7 platforms, and $8 a month in total with X.',
    url:         'https://socialmate.studio/vs/hypefury',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/hypefury' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
