import StreamerGearLink from '@/components/StreamerGearLink'
import type { Metadata } from 'next'
import Link from 'next/link'
import PublicLayout from '@/components/PublicLayout'
import { OG_IMAGES } from '@/lib/og-image'

const TITLE = 'SocialMate in OBS: post your go-live from a dock'
const DESC = 'Add SocialMate as a custom browser dock in OBS Studio. Post "I\'m live" to Bluesky, Discord, Telegram, Mastodon and more without leaving OBS. Free, no plugin.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  openGraph: { title: TITLE, description: DESC, url: 'https://socialmate.studio/obs', images: OG_IMAGES },
  alternates: { canonical: 'https://socialmate.studio/obs' },
}

const STEPS = [
  'Open OBS Studio (version 27 or newer).',
  'In the top menu, choose Docks, then Custom Browser Docks.',
  'Name it SocialMate and paste https://socialmate.studio/dock as the URL. Press Apply.',
  'Sign in inside the new dock with your SocialMate email and password. OBS remembers it.',
  'Drag the dock wherever you like. Write your go-live post, pick platforms, press Post everywhere.',
]

const faq = [
  { q: 'Is it free?', a: 'Yes. The dock works on the Free plan. Posts count toward your monthly post limit like any other post, and X needs Pro or an X Booster pack.' },
  { q: 'Do I need to install a plugin?', a: 'No. Custom Browser Docks are built into OBS Studio, so the dock is just a web page inside OBS. Nothing to download.' },
  { q: 'Can it post when I go live, without pressing anything?', a: 'Yes, with Go-Live Alerts. Type your channel once and SocialMate posts every time your stream starts. The dock links to it.' },
  { q: 'Why sign in with email instead of Google?', a: 'Google blocks its sign-in screen inside embedded browsers like OBS docks. If your account uses Google, set a password from Forgot password on the sign-in page and use that in the dock.' },
]

export default function ObsPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  }
  return (
    <PublicLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-3">For streamers</p>
        <h1 className="text-3xl sm:text-4xl font-black text-ink-high mb-4">Post your go-live without leaving OBS</h1>
        <p className="text-ink-body text-lg mb-10">Add SocialMate as a dock in OBS Studio. Write one post, pick your platforms, and it goes to Bluesky, Discord, Telegram, Mastodon, LinkedIn and X at once. No plugin, nothing to install.</p>

        <h2 className="text-xl font-black text-ink-high mb-4">Set it up in a minute</h2>
        <ol className="space-y-3 mb-8 list-decimal pl-5 text-ink-body">
          {STEPS.map(s => <li key={s}>{s}</li>)}
        </ol>
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/5 p-4 mb-12">
          <p className="text-sm text-ink-body">Dock URL: <code className="font-mono text-amber-400">https://socialmate.studio/dock</code></p>
          <p className="text-sm text-ink-muted mt-1">No account yet? <Link href="/signup" className="text-amber-400 underline">Start free</Link>, connect a platform, then add the dock.</p>
        </div>

        <h2 className="text-xl font-black text-ink-high mb-4">Or let it post on its own</h2>
        <p className="text-ink-body mb-12">Go-Live Alerts watch your channel and post the moment your stream starts, with your title and link filled in. One post per stream, so a dropped stream that restarts doesn&apos;t post twice. <Link href="/live-alerts" className="text-amber-400 underline">Set up an alert</Link>.</p>

        <h2 className="text-xl font-black text-ink-high mb-4">Questions</h2>
        <dl className="space-y-5">
          {faq.map(f => (
            <div key={f.q}>
              <dt className="font-bold text-ink-high">{f.q}</dt>
              <dd className="text-ink-body mt-1">{f.a}</dd>
            </div>
          ))}
        </dl>
        <StreamerGearLink from="obs" className="mt-12 max-w-md" />
      </div>
    </PublicLayout>
  )
}
