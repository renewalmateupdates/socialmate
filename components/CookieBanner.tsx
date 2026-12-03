'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'

// Rendered on the server, so it paints with the page. It used to appear only
// after hydration: on a slow phone about 2.5 s after the first paint, as the
// largest thing on /signup and /login, over the button someone was about to
// press. For anyone who has already answered, the head script in app/layout.tsx
// marks <html> and app/globals.css hides it before the first paint.
const CONSENT_KEY = 'cookie_consent'

export default function CookieBanner() {
  const [answered, setAnswered] = useState(false)

  useEffect(() => {
    try {
      if (localStorage.getItem(CONSENT_KEY)) setAnswered(true)
    } catch { /* storage blocked: keep showing it */ }
  }, [])

  const answer = (choice: 'accepted' | 'declined') => {
    try { localStorage.setItem(CONSENT_KEY, choice) } catch { /* storage blocked */ }
    setAnswered(true)
  }

  if (answered) return null

  return (
    // data-nosnippet: it is in every page's HTML, and must never be what a
    // search result quotes.
    <div data-nosnippet className="cookie-banner fixed bottom-0 left-0 right-0 z-50 p-3 sm:p-6" style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}>
      <div className="max-w-4xl mx-auto bg-panel border border-edge rounded-2xl shadow-2xl shadow-black/50 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
        <div className="flex-1 min-w-0">
          {/* These widgets render from the root layout, OUTSIDE any page's `dark`
              wrapper, so `dark:` variants never activate here and the light-mode
              base classes were what actually shipped. Token classes only. */}
          <p className="mb-1.5 hidden sm:block font-mono text-eyebrow uppercase text-ink-muted">Cookies</p>
          <p className="text-small leading-relaxed text-ink-body">
            We use essential cookies to keep you signed in and keep the app secure. No advertising cookies, no tracking pixels.{' '}
            <Link href="/privacy" className="text-ink-high font-medium underline hover:no-underline">
              Privacy Policy →
            </Link>
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => answer('declined')}
            className="tap min-h-11 px-4 py-2 text-small text-ink-muted hover:text-ink-high border border-edge hover:border-edge-lit rounded-xl"
          >
            Decline
          </button>
          <button
            onClick={() => answer('accepted')}
            className="tap min-h-11 px-4 py-2 text-small font-semibold bg-amber text-void rounded-xl hover:bg-amber/90"
          >
            Accept all
          </button>
        </div>
      </div>
    </div>
  )
}
