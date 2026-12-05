import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Social Media Tools for Streamers & Clippers — SocialMate',
  description: 'Turn Twitch clips and YouTube videos into scheduled posts, and upload videos to TikTok and YouTube. Free tools for streamers and clippers; X needs Pro.',
  openGraph: {
    title: 'Social Media Tools for Streamers & Clippers — SocialMate',
    description: 'Browse your Twitch clips and YouTube videos, pick the best moments, and send them to Compose to schedule on Bluesky, Mastodon, Discord, Telegram, and X on Pro.',
    url: 'https://socialmate.studio/for/streamers',
    images: [{ url: 'https://socialmate.studio/og-image.png', width: 1270, height: 760, alt: 'SocialMate for Streamers' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Social Media Tools for Streamers & Clippers — SocialMate',
    description: 'Schedule posts about your Twitch clips in seconds. Free on all plans; X needs Pro.',
    images: ['https://socialmate.studio/og-image.png'],
  },
  alternates: { canonical: 'https://socialmate.studio/for/streamers' },
}

export default function StreamersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
