import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'Social Media Glossary',
  description: 'Plain-language definitions of the social media terms creators and marketers run into, from algorithm and engagement rate to webhooks.',
  openGraph: {
    title:       'Social Media Glossary',
    description: 'Plain-language definitions of the social media terms creators and marketers run into, from algorithm and engagement rate to webhooks.',
    url:         'https://socialmate.studio/glossary',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/glossary' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
