import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Connect an app',
  description: 'Let an AI assistant schedule posts in your SocialMate account.',
  robots: { index: false, follow: false },
}

export default function ConsentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
