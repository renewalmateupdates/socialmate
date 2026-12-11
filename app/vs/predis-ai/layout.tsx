import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Predis.ai (2026): Full Comparison',
  description: 'Predis.ai makes images and video from $19 a month, posting from $40. SocialMate schedules posts free for 250 a month on 7 platforms, with AI writing tools.',
  openGraph: {
    title:       'SocialMate vs Predis.ai (2026)',
    description: 'Predis.ai makes the visuals. SocialMate gets your posts out on 8 platforms, 7 of them free.',
    url:         'https://socialmate.studio/vs/predis-ai',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/predis-ai' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
