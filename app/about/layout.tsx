import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'About',
  description: 'SocialMate is a social media scheduler built by one bootstrapped founder. The origin story, the mission, and who is behind it.',
  openGraph: {
    title: 'About SocialMate',
    description: 'SocialMate is a social media scheduler built by one bootstrapped founder. The origin story, the mission, and who is behind it.',
    url: 'https://socialmate.studio/about',
    images: OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/about' },
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
