import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Social Media for Restaurants & Food Businesses — SocialMate',
  description: 'Free social media scheduling for restaurants and cafes. Schedule menu and special posts to TikTok and more, with AI captions. X needs Pro at $8 a month.',
  openGraph: {
    title: 'Social Media for Restaurants & Food Businesses — SocialMate',
    description: 'Schedule your daily specials, menu drops, and behind-the-kitchen content across 8 platforms without leaving the kitchen. Free forever on 7 of them.',
    url: 'https://socialmate.studio/for/restaurants',
    images: [{ url: 'https://socialmate.studio/og-image.png', width: 1270, height: 760, alt: 'SocialMate for Restaurants' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Social Media for Restaurants & Food Businesses — SocialMate',
    description: 'Restaurant social media scheduling. Free forever or $8/month.',
    images: ['https://socialmate.studio/og-image.png'],
  },
  alternates: { canonical: 'https://socialmate.studio/for/restaurants' },
}

export default function RestaurantsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
