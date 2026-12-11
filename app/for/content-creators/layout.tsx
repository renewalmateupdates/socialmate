import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Social Media for Content Creators — SocialMate',
  description: 'Run 8 platforms from one place (7 free, X on Pro), write faster with AI tools, and schedule ahead so posting doesn\'t run your day. Free, or $8 a month.',
  openGraph: {
    title: 'Social Media for Content Creators — SocialMate',
    description: 'One dashboard for Bluesky, X, TikTok, YouTube, LinkedIn, Discord, Telegram, and Mastodon. SOMA, on Pro, turns your ideas into a week of posts.',
    url: 'https://socialmate.studio/for/content-creators',
    images: [{ url: 'https://socialmate.studio/og-image.png', width: 1270, height: 760, alt: 'SocialMate for Content Creators' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Social Media for Content Creators — SocialMate',
    description: 'Manage 8 platforms from one dashboard, 7 of them free. AI writes content in your voice.',
    images: ['https://socialmate.studio/og-image.png'],
  },
  alternates: { canonical: 'https://socialmate.studio/for/content-creators' },
}

export default function ContentCreatorsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
