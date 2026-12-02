import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

// Indexed since Nov 5, 2026, when the first real testimonial went up. It was
// noindex while empty, because an empty wall reads as thin content.
export const metadata: Metadata = {
  title: 'Wall of Love',
  description: 'What creators, founders and teams say about SocialMate, in their own words.',
  openGraph: {
    title:       'Wall of Love',
    description: 'What creators, founders and teams say about SocialMate, in their own words.',
    url:         'https://socialmate.studio/wall-of-love',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/wall-of-love' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
