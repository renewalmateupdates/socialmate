import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Social Media Management for Agencies — SocialMate',
  description: 'Manage every client from one dashboard. SocialMate Agency plan: 2,000 AI credits, 15 seats, 5 client workspaces — $29/month.',
  openGraph: {
    title: 'Social Media Management for Agencies — SocialMate',
    description: 'Stop paying $299/month for agency tools. SocialMate gives you 5 client workspaces, 15 team seats, and 2,000 AI credits for $29/month.',
    url: 'https://socialmate.studio/for/agencies',
    images: [{ url: 'https://socialmate.studio/og-image.png', width: 1270, height: 760, alt: 'SocialMate for Agencies' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Social Media Management for Agencies — SocialMate',
    description: 'Agency social media scheduling for $29/month. Client workspaces, team seats and AI tools included.',
    images: ['https://socialmate.studio/og-image.png'],
  },
  alternates: { canonical: 'https://socialmate.studio/for/agencies' },
}

export default function AgenciesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
