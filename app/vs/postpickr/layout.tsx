import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs PostPickr (2026) — Full Comparison',
  description: 'PostPickr starts at €8/month and is focused on European markets with limited platform support. SocialMate covers 8 platforms including TikTok and LinkedIn, all free except X.',
  openGraph: {
    title:       'SocialMate vs PostPickr (2026)',
    description: 'PostPickr charges €8+/month with no Discord, Telegram, or Bluesky support. SocialMate is free on 7 platforms (X needs Pro), with 15+ AI tools.',
    url:         'https://socialmate.studio/vs/postpickr',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/postpickr' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
