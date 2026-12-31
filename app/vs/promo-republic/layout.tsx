import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs PromoRepublic (2026) — Full Comparison',
  description: 'PromoRepublic costs $25/month per location with no TikTok or LinkedIn free tier. SocialMate covers 8 platforms including TikTok and LinkedIn, all free except X.',
  openGraph: {
    title:       'SocialMate vs PromoRepublic (2026)',
    description: 'PromoRepublic is $25/month per location with no TikTok. SocialMate is free on 7 of its 8 platforms, TikTok and LinkedIn included.',
    url:         'https://socialmate.studio/vs/promo-republic',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/promo-republic' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
