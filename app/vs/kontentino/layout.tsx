import type { Metadata } from 'next'
import { OG_IMAGES } from '@/lib/og-image'

export const metadata: Metadata = {
  title: 'SocialMate vs Kontentino (2026) — Full Comparison',
  description: "Kontentino is an enterprise content collaboration tool at $99/mo+. SocialMate Agency is $29/mo — less than a third of the price — with Discord, Telegram, Bluesky, 15 AI tools, and SOMA.",
  openGraph: {
    title:       'SocialMate vs Kontentino (2026)',
    description: "Kontentino: $99/mo+ enterprise tool, no Discord/Telegram/Bluesky. SocialMate Agency: $29/mo — 8 platforms, 15 AI tools, SOMA, client workspaces included.",
    url:         'https://socialmate.studio/vs/kontentino',
    images:      OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/vs/kontentino' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
