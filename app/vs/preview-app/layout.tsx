import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Preview App (2026) — Full Comparison',
  description: "Preview App is Instagram/Pinterest focused at $8/mo+. SocialMate covers 7 platforms including Discord and Telegram, has 15 AI tools, SOMA autonomous content on Pro, and a free plan on 6 platforms.",
  openGraph: {
    title:       'SocialMate vs Preview App (2026)',
    description: "Preview App: Instagram/Pinterest only, $8/mo+. SocialMate: 7 platforms (6 on the free plan), 15 AI tools, SOMA, $8/mo Pro.",
    url:         'https://socialmate.studio/vs/preview-app',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/preview-app' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
