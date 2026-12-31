import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Typefully (2026) — Full Comparison",
  description: "Typefully is a great editor for X and LinkedIn, with 10 free posts a month. SocialMate has 250 free posts a month, plus TikTok, YouTube and Discord.",
  openGraph: {
    title:       "SocialMate vs Typefully (2026)",
    description: "Typefully is a great editor for X and LinkedIn, with 10 free posts a month. SocialMate has 250 free posts a month, plus TikTok, YouTube and Discord.",
    url:         'https://socialmate.studio/vs/typefully',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/typefully' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
