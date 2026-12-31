import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Combin (2026) — Full Comparison",
  description: "Combin's address now opens a different product. Here is what SocialMate does instead, and what it doesn't do yet, such as posting to Instagram.",
  openGraph: {
    title:       "SocialMate vs Combin (2026)",
    description: "Combin's address now opens a different product. Here is what SocialMate does instead, and what it doesn't do yet, such as posting to Instagram.",
    url:         'https://socialmate.studio/vs/combin',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/combin' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
