import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  alternates: { canonical: 'https://socialmate.studio/faq' },
  title: 'FAQ — SocialMate',
  description: 'Answers to common questions about SocialMate, SOMA, Studio Stax, pricing, and how everything works.',
  openGraph: {
    title: 'SocialMate FAQ',
    description: 'Answers to common questions about SocialMate, SOMA, Studio Stax, pricing, and how everything works.',
    url: 'https://socialmate.studio/faq',
    images: OG_IMAGES,
  },
}

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
