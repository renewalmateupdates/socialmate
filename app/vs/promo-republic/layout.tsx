import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs PromoRepublic (2026) — Full Comparison',
  description: 'PromoRepublic costs $49/month with no TikTok or LinkedIn free tier. SocialMate covers 7 platforms including TikTok and LinkedIn, all free except X.',
  openGraph: {
    title:       'SocialMate vs PromoRepublic (2026)',
    description: 'PromoRepublic is $49/month with no TikTok. SocialMate is free on 6 of its 7 platforms, TikTok and LinkedIn included.',
    url:         'https://socialmate.studio/vs/promo-republic',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/promo-republic' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
