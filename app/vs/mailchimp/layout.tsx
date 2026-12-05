import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Mailchimp (2026) — Full Comparison',
  description: "Mailchimp is an email marketing tool that starts at $13/month. SocialMate is a dedicated social media scheduler for 8 platforms, 7 of them free, all 8 on $8/month Pro. No email list required.",
  openGraph: {
    title:       'SocialMate vs Mailchimp (2026)',
    description: "Mailchimp starts at $13/month and focuses on email. SocialMate schedules 8 social platforms with AI tools, bulk scheduling, and analytics, free forever on 7 of them.",
    url:         'https://socialmate.studio/vs/mailchimp',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/mailchimp' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
