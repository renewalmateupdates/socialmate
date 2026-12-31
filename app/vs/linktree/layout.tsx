import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Linktree (2026) — Full Comparison",
  description: "Linktree is a link in bio page, free or from $9 a month. SocialMate has a free link page plus a scheduler for 250 posts a month on 7 platforms.",
  openGraph: {
    title:       "SocialMate vs Linktree (2026)",
    description: "Linktree is a link in bio page, free or from $9 a month. SocialMate has a free link page plus a scheduler for 250 posts a month on 7 platforms.",
    url:         'https://socialmate.studio/vs/linktree',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/linktree' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
