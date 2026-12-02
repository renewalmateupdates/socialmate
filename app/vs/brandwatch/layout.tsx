import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Brandwatch (2026) — Full Comparison',
  description: "Brandwatch costs $1,000+/month for enterprise social listening. SocialMate gives you competitor tracking, scheduling, 15+ AI tools, and 7 platforms, 6 of them free.",
  openGraph: {
    title:       'SocialMate vs Brandwatch (2026)',
    description: "Brandwatch starts at $1,000+/month. SocialMate includes competitor tracking, scheduling, and AI tools — free to start.",
    url:         'https://socialmate.studio/vs/brandwatch',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/brandwatch' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
