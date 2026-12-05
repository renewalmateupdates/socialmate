import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Social Media for Podcasters — SocialMate',
  description: 'Stop promoting your podcast across 5 different apps. Schedule episode drops to your text platforms in one go and clips to YouTube and TikTok (X on Pro), generate AI captions for audiogram posts, and grow your listener community — free forever or $8/month.',
  openGraph: {
    title: 'Social Media for Podcasters — SocialMate',
    description: 'Schedule episode announcements to Bluesky, LinkedIn, Discord, Telegram, Mastodon and X (on Pro) in one go, and clips to YouTube and TikTok.',
    url: 'https://socialmate.studio/for/podcasters',
    images: [{ url: 'https://socialmate.studio/og-image.png', width: 1270, height: 760, alt: 'SocialMate for Podcasters' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Social Media for Podcasters — SocialMate',
    description: 'Promote your podcast on 8 platforms from one dashboard (7 free, X on Pro). Free tools built for podcasters.',
    images: ['https://socialmate.studio/og-image.png'],
  },
  alternates: { canonical: 'https://socialmate.studio/for/podcasters' },
}

export default function PodcastersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
