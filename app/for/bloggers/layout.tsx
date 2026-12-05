import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Social Media for Bloggers — SocialMate',
  description: 'You wrote the post. Now promote it on 8 platforms (7 free, X on Pro) without the manual work. Import posts from your RSS feed as drafts and schedule them. Free forever or $8/month.',
  openGraph: {
    title: 'Social Media for Bloggers — SocialMate',
    description: 'Import posts from your RSS feed as drafts, then schedule the promotion to Bluesky, LinkedIn, Mastodon, Discord, Telegram, and X on Pro.',
    url: 'https://socialmate.studio/for/bloggers',
    images: [{ url: 'https://socialmate.studio/og-image.png', width: 1270, height: 760, alt: 'SocialMate for Bloggers' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Social Media for Bloggers — SocialMate',
    description: 'Paste your blog RSS feed, pick a post, and schedule its promotion.',
    images: ['https://socialmate.studio/og-image.png'],
  },
  alternates: { canonical: 'https://socialmate.studio/for/bloggers' },
}

export default function BloggersLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
