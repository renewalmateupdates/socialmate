import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs SEMrush Social (2026) — Full Comparison',
  description: 'SEMrush Social is an expensive add-on to an already costly SEO platform. SocialMate is a standalone social scheduler for 8 platforms, 7 of them free.',
  openGraph: {
    title:       'SocialMate vs SEMrush Social (2026)',
    description: 'SEMrush Social requires paying for SEMrush first. SocialMate is standalone social scheduling for 8 platforms, 7 of them free.',
    url:         'https://socialmate.studio/vs/semrush-social',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/semrush-social' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
