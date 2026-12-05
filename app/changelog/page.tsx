import { Metadata } from 'next'
import PublicLayout from '@/components/PublicLayout'
import { OG_IMAGES } from '@/lib/og-image'
import { CHANGELOG, type BadgeType } from '@/lib/changelog'

export const metadata: Metadata = {
  title: 'Changelog — SocialMate',
  description: 'Every update, improvement, and fix — tracked publicly. See what we\'ve shipped at SocialMate.',
  openGraph: {
    title: 'SocialMate Changelog',
    description: 'Every update, improvement, and fix — tracked publicly. See what we\'ve shipped at SocialMate.',
    url: 'https://socialmate.studio/changelog',
    images: OG_IMAGES,
  },
  alternates: { canonical: 'https://socialmate.studio/changelog' },
}

const BADGE_STYLES: Record<BadgeType, string> = {
  New:      'bg-amber-900/50 text-amber-300 border border-amber-700/50',
  Improved: 'bg-amber-900/50 text-amber-300 border border-amber-700/50',
  Fixed:    'bg-green-900/50 text-green-300 border border-green-700/50',
}

export default function ChangelogPage() {
  return (
    <PublicLayout>
      <div style={{ backgroundColor: '#0a0a0a', minHeight: '100vh' }}>
        {/* Hero */}
        <div className="max-w-3xl mx-auto px-6 pt-20 pb-12 text-center">
          <div
            className="inline-block text-xs font-semibold px-3 py-1 rounded-full mb-5 uppercase tracking-widest"
            style={{ backgroundColor: '#1a0f2e', color: '#a78bfa', border: '1px solid #3b1f6e' }}
          >
            Changelog
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-4 tracking-tight">
            What&apos;s New
          </h1>
          <p className="text-lg text-gray-400 max-w-xl mx-auto">
            Every update, improvement, and fix — tracked publicly. We ship fast.
          </p>
        </div>

        {/* Timeline */}
        <div className="max-w-3xl mx-auto px-6 pb-24">
          <div className="relative">
            {/* Vertical line */}
            <div
              className="absolute left-0 top-0 bottom-0 w-px hidden sm:block"
              style={{ backgroundColor: '#222222', left: '11px' }}
            />

            <div className="space-y-12">
              {CHANGELOG.map((entry, index) => (
                <div key={index} className="relative sm:pl-10">
                  {/* Timeline dot */}
                  <div
                    className="absolute hidden sm:block w-6 h-6 rounded-full border-2 -left-[1px]"
                    style={{
                      backgroundColor: '#0a0a0a',
                      borderColor: '#7C3AED',
                      top: '4px',
                      left: '0px',
                    }}
                  >
                    <div
                      className="absolute inset-1 rounded-full"
                      style={{ backgroundColor: '#7C3AED' }}
                    />
                  </div>

                  {/* Card */}
                  <div
                    className="rounded-xl p-6"
                    style={{ backgroundColor: '#111111', border: '1px solid #222222' }}
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-center gap-3 mb-4">
                      <span
                        className="text-xs font-semibold px-3 py-1 rounded-full"
                        style={{ backgroundColor: '#1a0f2e', color: '#a78bfa', border: '1px solid #3b1f6e' }}
                      >
                        {entry.date}
                      </span>
                      <span className="text-white font-semibold text-base">
                        {entry.version}
                      </span>
                    </div>

                    {/* Changes list */}
                    <ul className="space-y-2.5">
                      {entry.changes.map((change, ci) => (
                        <li key={ci} className="flex items-start gap-3">
                          <span
                            className={`mt-0.5 flex-shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full ${BADGE_STYLES[change.type]}`}
                          >
                            {change.type}
                          </span>
                          <span className="text-gray-300 text-sm leading-relaxed">
                            {change.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer note */}
          <div
            className="mt-16 rounded-xl p-6 text-center"
            style={{ backgroundColor: '#111111', border: '1px solid #222222' }}
          >
            <p className="text-gray-400 text-sm">
              We ship updates weekly. Follow along on{' '}
              <a
                href="https://bsky.app"
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-400 hover:text-amber-300 underline underline-offset-2 transition-colors"
              >
                Bluesky
              </a>{' '}
              or{' '}
              <a
                href="/gilgamesh"
                className="text-amber-400 hover:text-amber-300 underline underline-offset-2 transition-colors"
              >
                join the waitlist
              </a>{' '}
              to stay in the loop.
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
