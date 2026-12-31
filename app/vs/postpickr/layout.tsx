import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs PostPickr (2026): Prices and Free Plans",
  description: "PostPickr starts at €19 a month before VAT, with a small free plan of 3 channels. SocialMate's free plan has 250 posts a month on 7 platforms. Pro is $8 a month.",
  openGraph: {
    title:       'SocialMate vs PostPickr (2026)',
    description: "PostPickr starts at €19 a month before VAT, with a small free plan of 3 channels. SocialMate's free plan has 250 posts a month on 7 platforms. Pro is $8 a month.",
    url:         'https://socialmate.studio/vs/postpickr',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/postpickr' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
