import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs ConvertKit (2026) — Full Comparison',
  description: "ConvertKit (Kit) starts at $25+/month for creator email tools. SocialMate is a social media scheduler with 15+ AI tools across 8 platforms, 7 of them free.",
  openGraph: {
    title:       'SocialMate vs ConvertKit (2026)',
    description: "ConvertKit = creator email platform, $25+/month. SocialMate = social scheduler, 8 platforms (7 free), AI tools.",
    url:         'https://socialmate.studio/vs/convertkit',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/convertkit' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
