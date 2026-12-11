import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Substack (2026) — Full Comparison',
  description: "Substack is for newsletters. SocialMate schedules social posts to TikTok, YouTube, LinkedIn, Bluesky, Discord and more. Many creators use both.",
  openGraph: {
    title:       'SocialMate vs Substack (2026)',
    description: "Substack publishes newsletters. SocialMate schedules social posts across 8 platforms with AI tools and analytics. They solve different problems — use both together.",
    url:         'https://socialmate.studio/vs/substack',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/substack' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
