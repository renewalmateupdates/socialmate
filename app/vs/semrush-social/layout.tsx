import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs Semrush Social (2026) — Full Comparison",
  description: "Semrush Social sits inside a search marketing suite. SocialMate is a scheduler on its own, free for 250 posts a month on 7 platforms, with an $8 Pro plan.",
  openGraph: {
    title:       "SocialMate vs Semrush Social (2026)",
    description: "Semrush Social sits inside a search marketing suite. SocialMate is a scheduler on its own, free for 250 posts a month on 7 platforms, with an $8 Pro plan.",
    url:         'https://socialmate.studio/vs/semrush-social',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/semrush-social' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
