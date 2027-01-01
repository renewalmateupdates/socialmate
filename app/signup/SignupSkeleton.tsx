import Link from 'next/link'
import { AuthMascot } from '@/components/instrument/AuthShell'
import { SENTENCES } from '@/lib/site-facts'

// Static signup skeleton: the route's loading state AND the Suspense fallback
// around SignupForm. SignupForm reads useSearchParams(), which bails the page out
// of prerendering, so the fallback IS the HTML the server sends. It used to be an
// empty dark div: no heading, no text, and nothing painted until the whole JS
// bundle had hydrated (a logged-out crawl of the sitemap showed /signup with no
// <h1> and about 30 characters of text, the one page where /login already ships
// a real skeleton). This is pure static JSX, so it prerenders into the HTML with
// the page's real heading and paints at once.
//
// It mirrors AuthShell's grid, header and field rhythm on purpose. A skeleton
// that doesn't match the real layout just trades a blank screen for a visible
// jump at hydration. Keep the heading and the default sub line the same as
// page.tsx's (scripts/test-signup-first-paint.mjs holds them to it).
export default function SignupSkeleton() {
  return (
    <div className="dark grid min-h-dvh bg-void font-body text-ink-body lg:grid-cols-[1fr_minmax(0,45%)]">
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between px-gutter py-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-8 w-8 rounded-lg" />
            <span className="font-display text-body font-medium tracking-tight text-ink-high">
              SocialMate Studio
            </span>
          </Link>
          <Link href="/login" className="text-small text-ink-muted transition-colors hover:text-ink-high">
            Sign in
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-gutter py-10">
          <div className="w-full max-w-sm">
            <AuthMascot />
            <h1 className="font-display text-display-md text-balance text-ink-high">Create your account</h1>
            <p className="mt-3 text-body text-ink-muted">{SENTENCES.signupNote}</p>

            <div className="mt-9">
              {/* Google button */}
              <div className="h-11 animate-pulse rounded-xl bg-panel" />

              <div className="my-7 flex items-center gap-4">
                <span className="h-px flex-1 bg-edge" />
                <span className="font-mono text-eyebrow uppercase text-ink-faint">or</span>
                <span className="h-px flex-1 bg-edge" />
              </div>

              {/* Email, password, confirm password */}
              <div className="mb-2 h-3 w-12 animate-pulse rounded bg-panel" />
              <div className="mb-5 h-12 animate-pulse rounded-xl bg-panel" />
              <div className="mb-2 h-3 w-20 animate-pulse rounded bg-panel" />
              <div className="mb-5 h-12 animate-pulse rounded-xl bg-panel" />
              <div className="mb-2 h-3 w-28 animate-pulse rounded bg-panel" />
              <div className="mb-6 h-12 animate-pulse rounded-xl bg-panel" />

              <div className="h-12 animate-pulse rounded-xl bg-amber/25" />
            </div>
          </div>
        </main>
        <div aria-hidden="true" className="cookie-room" />
      </div>

      {/* Aside placeholder: keeps the split from collapsing on first paint. */}
      <div className="hidden lg:block lg:border-l lg:border-edge lg:bg-panel" />
    </div>
  )
}
