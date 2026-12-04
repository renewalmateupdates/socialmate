import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs TweetDeck (2026) — Full Comparison',
  description: 'TweetDeck is X/Twitter-only and requires a paid X subscription. SocialMate supports 8 platforms, 7 of them free; X needs Pro. See the full comparison.',
  openGraph: {
    title:       'SocialMate vs TweetDeck (2026)',
    description: 'TweetDeck is locked to X/Twitter and requires a paid subscription. SocialMate is free on 7 platforms (X needs Pro), with 15+ AI tools.',
    url:         'https://socialmate.studio/vs/tweetdeck',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/tweetdeck' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
