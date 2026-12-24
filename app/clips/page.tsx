import type { Metadata } from 'next'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import ClipsPageClient from './ClipsPageClient'
import { getSignedInUser } from '@/lib/mfa'

export const metadata: Metadata = {
  title: 'Clips Studio: Make Clips From a Stream, Schedule Twitch and YouTube Posts',
  description: 'Open a stream or long video, get its best moments as vertical clips with captions, and post them. Or type a few lines and get a video. Catch a live Twitch stream as chat goes off, or schedule a post about a Twitch clip or YouTube video. Free on every plan (posting to X needs Pro).',
  openGraph: {
    title: 'SocialMate Clips Studio — Schedule Twitch & YouTube Content',
    description: 'Browse your Twitch clips or YouTube videos and schedule a post about any of them to Bluesky, Discord, Telegram, Mastodon, LinkedIn or X.',
    url: 'https://socialmate.studio/clips',
    images: [{ url: 'https://socialmate.studio/og-image.png', width: 1270, height: 760, alt: 'SocialMate Clips Studio' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SocialMate Clips Studio — Schedule Twitch & YouTube Content',
    description: 'Browse clips and schedule a post about any of them (X needs Pro). Free on all plans.',
    images: ['https://socialmate.studio/og-image.png'],
  },
  alternates: { canonical: 'https://socialmate.studio/clips' },
}

// Which tab the link named, so signing in lands on it and not on the first one.
const TABS = ['words', 'live']

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const { tab } = await searchParams
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) {
    const here = typeof tab === 'string' && TABS.includes(tab) ? `/clips?tab=${tab}` : '/clips'
    redirect(`/login?redirect=${encodeURIComponent(here)}`)
  }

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
