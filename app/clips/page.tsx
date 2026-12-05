import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import ClipsPageClient from './ClipsPageClient'
import { getSignedInUser } from '@/lib/mfa'

export const metadata: Metadata = {
  title: 'Clips Studio — Schedule Twitch & YouTube Clips',
  description: 'Browse your Twitch clips or YouTube videos and schedule them to 8 social platforms in one click. No extra tabs, no copy-pasting. Free on all SocialMate plans (posting to X needs Pro).',
  openGraph: {
    title: 'SocialMate Clips Studio — Schedule Twitch & YouTube Content',
    description: 'Browse your Twitch clips or YouTube videos and schedule them to Bluesky, Discord, Telegram, Mastodon, X/Twitter, and TikTok in one click.',
    url: 'https://socialmate.studio/clips',
    images: [{ url: 'https://socialmate.studio/og-image.png', width: 1270, height: 760, alt: 'SocialMate Clips Studio' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SocialMate Clips Studio — Schedule Twitch & YouTube Content',
    description: 'Browse clips, schedule to 8 platforms in one click (X needs Pro). Free on all plans.',
    images: ['https://socialmate.studio/og-image.png'],
  },
  alternates: { canonical: 'https://socialmate.studio/clips' },
}

export default async function Page() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) redirect('/login?redirect=/clips')

  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm" style={{ color: 'var(--text-faint)' }}>Loading…</div>
      </div>
    }>
      <ClipsPageClient />
    </Suspense>
  )
}
