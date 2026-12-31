import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Social Champ (2026) — Full Comparison',
  description: 'Social Champ posts to 12 networks, from $29 a month for 6 accounts. SocialMate Pro is $8, posts to Discord, and includes a clip maker and AI writing tools.',
  openGraph: {
    title:       'SocialMate vs Social Champ (2026)',
    description: "Social Champ: 12 networks, $29 a month for 6 accounts. SocialMate: $8 a month, with Discord and video tools.",
    url:         'https://socialmate.studio/vs/social-champ',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/social-champ' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
