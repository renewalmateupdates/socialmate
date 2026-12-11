import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  alternates: { canonical: 'https://socialmate.studio/soma' },
  title: 'SOMA — AI Marketing Agent',
  description:
    'SOMA, on SocialMate Pro and Agency, reads your weekly master doc and writes posts for X, LinkedIn, Bluesky, Mastodon, Discord and Telegram. You pick the mode.',
  // './' is the address of whichever page is being shared: the routes under
  // /soma are app pages, and none of them should share as this one.
  openGraph: {
    title: 'SOMA — AI Marketing Agent',
    description:
      'SOMA, on SocialMate Pro and Agency, reads your weekly master doc and writes posts for X, LinkedIn, Bluesky, Mastodon, Discord and Telegram. You pick the mode.',
    url: './',
    images: OG_IMAGES,
  },
}

export default function SomaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
