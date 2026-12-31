import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: "SocialMate vs TweetDeck (2026): What X Pro Needs Now",
  description: "TweetDeck is X Pro now, and X lists it only under Premium+. SocialMate schedules to 8 platforms, 7 of them free, with X on Pro for $8 a month.",
  openGraph: {
    title:       'SocialMate vs TweetDeck (2026)',
    description: "TweetDeck is X Pro now, and X lists it only under Premium+. SocialMate schedules to 8 platforms, 7 of them free, with X on Pro for $8 a month.",
    url:         'https://socialmate.studio/vs/tweetdeck',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/tweetdeck' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
