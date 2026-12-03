import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'Create your account',
  description: 'Create a free SocialMate account. No card required, and the free plan never expires.',
  openGraph: {
    title: 'Create your free SocialMate account',
    description: 'Create a free SocialMate account. No card required, and the free plan never expires.',
    url: 'https://socialmate.studio/signup',
    images: OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/signup' },
}

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
