'use client'
import { useState, useEffect, useRef, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Check } from 'lucide-react'
import { track, trackOnce } from '@/lib/analytics'
import { isDisposableEmail } from '@/lib/disposable-email-domains'
import { suggestEmailFix, inboxLinkFor } from '@/lib/email-help'
import { readBrowserAttribution } from '@/lib/attribution-client'
import { safeRedirectPath, setNewsletterCookie } from '@/lib/new-account'
import ResendConfirmation from '@/components/auth/ResendConfirmation'
import InAppBrowserNote from '@/components/auth/InAppBrowserNote'
import GoogleIdButton from '@/components/auth/GoogleIdButton'
import { useI18n } from '@/contexts/I18nContext'
import AuthShell from '@/components/instrument/AuthShell'
import { SENTENCES } from '@/lib/site-facts'
import { Label, Input, ErrorNote, Submit } from '@/components/instrument/form'
import SignupSkeleton from './SignupSkeleton'

const PERKS = [
  '8 live platforms (X needs Pro), more coming',
  '250 posts/month free forever',
  'Bulk scheduler and calendar',
  'SIGIL link in bio builder',
  'Team collaboration (2 seats)',
  'Analytics and best-times heatmap',
]

/** What you actually get, shown beside the form. jade = included. */
function SignupPerks() {
  return (
    <div>
      <p className="font-mono text-eyebrow uppercase text-jade">Included at $0</p>
      <ul className="mt-5 space-y-3">
        {PERKS.map(perk => (
          <li key={perk} className="flex items-start gap-3 text-small text-ink-body">
            <Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-jade" strokeWidth={3} aria-hidden="true" />
            {perk}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Required. A real checkbox so keyboard and screen readers get the right thing. */
function TosCheckbox({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  const { t } = useI18n()
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-edge bg-void accent-[var(--color-amber)]"
      />
      <span className="text-small leading-relaxed text-ink-muted">
        {t('signup.tos_i_agree')}{' '}
        <Link href="/terms" className="underline transition-colors hover:text-ink-high" onClick={e => e.stopPropagation()}>
          {t('signup.tos_terms')}
        </Link>
        {' '}{t('signup.and')}{' '}
        <Link href="/privacy" className="underline transition-colors hover:text-ink-high" onClick={e => e.stopPropagation()}>
          {t('signup.privacy')}
        </Link>
      </span>
    </label>
  )
}

function SignupForm() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [done, setDone] = useState(false)
  const [tosAccepted, setTosAccepted] = useState(false)
  const [newsletterOptIn, setNewsletterOptIn] = useState(false)
  // A Google press with the box unticked says so under that button. It used to
  // say so above "Create account", below the fold on a phone, so people pressed
  // it again and again and saw nothing happen (Dec 3, 2026).
  const [googleNeedsTos, setGoogleNeedsTos] = useState(false)
  const googleTosRef = useRef<HTMLDivElement>(null)
  // "Did you mean gmail.com?" One signup in five typed by email never
  // confirmed, and one of them had typed gmaip.com: that confirmation could
  // never arrive. Submit is held once per address; pressing again keeps it.
  const [typoSuggestion, setTypoSuggestion] = useState<string | null>(null)
  const [typoKeptFor, setTypoKeptFor] = useState('')
  const router = useRouter()
  const searchParams = useSearchParams()

  const redirectTo = searchParams.get('redirect') || ''
  // Keep the destination when someone switches to sign in (a free tool's
  // "Schedule this post" sends people here with redirect=/compose?from=tool).
  const loginHref = redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : '/login'
  const fromTool = searchParams.get('from') === 'tool'
  const fromToolImage = searchParams.get('from') === 'tool-image'
  const fromClip = searchParams.get('from') === 'clip'
  // A free tool or a guide PDF asked for an account (lib/account-first.ts).
  const comingBack = searchParams.get('from') === 'back'
  // Derived directly from the URL rather than mirrored into state via an
  // effect — useSearchParams() already resolves synchronously on the first
  // render (server and client agree, since both know the request URL), so
  // routing it through a post-mount setState just delayed the "Invited by a
  // friend" banner past first paint, causing it to pop in and push the form
  // down. That was a real chunk of this page's measured CLS (0.34, "Poor").
  const refCode = searchParams.get('ref') || ''

  // Where this visitor came from is recorded on the first page they landed on,
  // by components/AttributionCapture in the root layout. It used to be recorded
  // here, which lost the source for everyone who clicked through from another
  // page first (see lib/attribution.ts).

  // Arrival. Anonymous, so GA4 only.
  useEffect(() => { track('signup_viewed'); trackOnce('signup_viewed') }, [])

  // Someone already signed in has nothing to sign up for. "Start free" buttons
  // all land here, and a signed-in visitor got this form again.
  useEffect(() => {
    let left = false
    supabase.auth.getUser().then(({ data, error }) => {
      if (error && error.name !== 'AuthSessionMissingError') console.warn('[signup] session check failed:', error.message)
      if (!left && data.user) router.replace(safeRedirectPath(redirectTo) ?? '/dashboard')
    })
    return () => { left = true }
  }, [router, redirectTo])

  const handleGoogleSignup = async () => {
    track('signup_started', { method: 'google', ...(!tosAccepted && { needs_terms: true }) })
    if (!tosAccepted) {
      setGoogleNeedsTos(true)
      // On a short phone the box can sit under the cookie bar: bring it up.
      requestAnimationFrame(() => googleTosRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
      return
    }
    setGoogleNeedsTos(false)
    setGoogleLoading(true)
    setError('')
    setNewsletterCookie(newsletterOptIn)
    const callbackUrl = redirectTo
      ? `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}`
      : `${window.location.origin}/auth/callback`
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl },
    })
    if (error) {
      setError(error.message)
      setGoogleLoading(false)
    }
  }

  // Strength stays inside the colour system: alert for "this is a problem",
  // neutral for "acceptable", jade for "good". No invented yellow/blue scale.
  const passwordStrength = (pw: string) => {
    if (!pw) return { score: 0, label: '', color: '' }
    let score = 0
    if (pw.length >= 8) score++
    if (/[A-Z]/.test(pw)) score++
    if (/[0-9]/.test(pw)) score++
    if (/[^A-Za-z0-9]/.test(pw)) score++
    if (score <= 1)   return { score, label: 'Weak',   color: 'bg-alert' }
    if (score === 2)  return { score, label: 'Fair',   color: 'bg-alert/70' }
    if (score === 3)  return { score, label: 'Good',   color: 'bg-ink-muted' }
    return { score, label: 'Strong', color: 'bg-jade' }
  }

  const strength = passwordStrength(password)

  const handleSignup = async (e: React.FormEvent) => {
    track('signup_started', { method: 'email' })
    e.preventDefault()
    setError('')
    if (!tosAccepted) { setError('Accept the Terms and Privacy Policy to continue.'); return }
    if (!email.trim()) { setError('Enter your email'); return }
    if (!email.includes('@')) { setError('Enter a valid email'); return }
    if (isDisposableEmail(email)) { setError('Disposable email addresses are not allowed. Please use a real email.'); return }
    const fix = suggestEmailFix(email)
    if (fix && typoKeptFor !== email.trim()) {
      setTypoSuggestion(fix)
      setTypoKeptFor(email.trim())
      setError(`Did you mean ${fix}? Fix it above, or press Create account again to keep ${email.trim()}.`)
      return
    }
    if (!password) { setError('Choose a password'); return }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return }
    if (password !== confirmPassword) { setError('Passwords do not match'); return }
    setLoading(true)
    // This form carries the box itself; forget the answer from an abandoned Google press.
    setNewsletterCookie(null)
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: redirectTo
          ? `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}`
          : `${window.location.origin}/auth/callback`,
        // Attribution rides along on the account too: the confirmation link is
        // often opened on another device, where none of these cookies exist.
        data: {
          referral_code: refCode || null,
          newsletter_opted_in: newsletterOptIn,
          attribution: readBrowserAttribution(),
        },
      },
    })
    if (error) {
      setError(error.message.includes('already registered') ? 'This email is already registered. Try signing in.' : error.message)
      setLoading(false)
      return
    }
    setDone(true)
    setLoading(false)
  }

  if (done) {
    const inbox = inboxLinkFor(email)
    return (
      <AuthShell
        headline="Confirm your email"
        sub="One click and your account is live."
        altHref={loginHref}
        altLabel="Sign in"
        asideNote={<SignupPerks />}
      >
        <div className="rounded-2xl border border-edge bg-panel p-6">
          <p className="font-mono text-eyebrow uppercase text-ink-muted">Sent to</p>
          <p className="mt-2 break-all font-mono text-mono text-ink-high">{email}</p>
          <p className="mt-5 text-small leading-relaxed text-ink-muted">
            Open the link in that email to finish setting up. If it hasn&apos;t arrived
            in a few minutes, check your spam folder.
          </p>
          {inbox && (
            <a
              href={inbox.href}
              target="_blank"
              rel="noopener noreferrer"
              className="tap mt-5 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-amber text-small font-semibold text-void transition-colors hover:bg-amber/90"
            >
              {inbox.label}
            </a>
          )}
        </div>

        {/* This screen used to be a dead end: no way to send the email again,
            and no way back to fix a mistyped address. */}
        <div className="mt-6 space-y-5">
          <div>
            <p className="mb-2 text-small text-ink-muted">Nothing after a few minutes?</p>
            <ResendConfirmation email={email} redirect={redirectTo || undefined} startCoolingDown />
          </div>
          {/* Supabase answers a sign-up for an existing account as if it were
              new, and sends nothing, so this screen would wait forever. Said to
              everyone: telling only them would reveal who has an account. */}
          <p className="text-small leading-relaxed text-ink-muted">
            Already have an account with this email? Then no new email is sent.{' '}
            <Link href={loginHref} className="text-amber underline underline-offset-2 transition-colors hover:text-amber/80">
              Sign in instead
            </Link>
            {' '}(with Google, if that&apos;s how you joined).
          </p>
          <p className="text-small text-ink-muted">
            Wrong address?{' '}
            <button
              type="button"
              onClick={() => { setDone(false); setError('') }}
              className="text-amber underline underline-offset-2 transition-colors hover:text-amber/80"
            >
              Change it
            </button>
          </p>
        </div>

        <button
          onClick={() => router.push(loginHref)}
          className="mt-6 text-small text-ink-muted transition-colors hover:text-ink-high"
        >
          Go to sign in
        </button>
      </AuthShell>
    )
  }

  // altLabel is a literal, not t(): there is no signup.have_account key, and
  // t() returns the key itself when one is missing, so a `||` fallback never
  // fires and "signup.have_account" renders straight into the page.
  return (
    <AuthShell
      headline="Create your account"
      sub={fromTool
        ? 'Your post is saved in this browser and opens as your first post. Free plan, no card, about a minute.'
        : fromToolImage
          ? 'Your image is saved in this browser and waits for you in Compose. Free plan, no card, about a minute.'
          : fromClip
            ? 'Your clip is saved in this browser and opens in Video Studio. Free plan, no card, about a minute.'
            : comingBack
              ? 'Free plan, no card, about a minute. Then you go straight back to what you came for.'
              : SENTENCES.signupNote}
      mascot
      altHref={loginHref}
      altLabel="Sign in"
      asideNote={<SignupPerks />}
    >
      {refCode && (
        <div className="mb-6 rounded-xl border border-amber/40 bg-amber/10 px-4 py-3">
          <p className="font-mono text-eyebrow uppercase text-amber">Invited by a friend</p>
          <p className="mt-1.5 text-small text-ink-muted">
            Your referral code <span className="font-mono text-ink-high">{refCode}</span> is applied.
          </p>
        </div>
      )}

      <InAppBrowserNote />

      <GoogleIdButton
        enabled={tosAccepted}
        redirect={redirectTo || null}
        text="signup_with"
        onStart={() => { track('signup_started', { method: 'google', via: 'gis' }); setGoogleNeedsTos(false); setError(''); setNewsletterCookie(newsletterOptIn) }}
        onError={setError}
        fallback={
          <button
            onClick={handleGoogleSignup}
            disabled={googleLoading}
            className="tap flex w-full items-center justify-center gap-3 rounded-xl border border-edge py-3 text-small font-medium text-ink-body transition-colors hover:border-edge-lit hover:bg-panel disabled:opacity-50"
          >
            {googleLoading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-edge border-t-ink-muted" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
            )}
            Continue with Google
          </button>
        }
      />

      {googleNeedsTos && (
        <div ref={googleTosRef} className="mt-3 space-y-3 scroll-mb-56 sm:scroll-mb-40">
          {!tosAccepted && <ErrorNote>Tick the box below, then press Continue with Google again.</ErrorNote>}
          <TosCheckbox checked={tosAccepted} onChange={setTosAccepted} />
        </div>
      )}

      <div className="my-7 flex items-center gap-4">
        <span className="h-px flex-1 bg-edge" />
        <span className="font-mono text-eyebrow uppercase text-ink-faint">{t('signup.divider') || 'or'}</span>
        <span className="h-px flex-1 bg-edge" />
      </div>

      <form onSubmit={handleSignup} className="space-y-5">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={e => { setEmail(e.target.value); setTypoSuggestion(null) }}
            onBlur={() => {
              const fix = suggestEmailFix(email)
              setTypoSuggestion(fix && typoKeptFor !== email.trim() ? fix : null)
            }}
            placeholder="you@example.com"
          />
          {typoSuggestion && (
            <p className="mt-2 text-small text-ink-muted">
              Did you mean{' '}
              {/* The "?" sits inside the button: a <button> always renders as
                  inline-block, so outside it the "?" wrapped onto its own line
                  after a long address on a phone. */}
              <button
                type="button"
                onClick={() => { setEmail(typoSuggestion); setTypoSuggestion(null); setError('') }}
                className="break-all py-1 text-left font-mono text-amber transition-colors hover:text-amber/80"
              >
                <span className="underline underline-offset-2">{typoSuggestion}</span>
                <span className="font-sans text-ink-muted">?</span>
              </button>
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              name="new-password"
              autoComplete="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="pr-16"
            />
            <button
              type="button"
              onClick={() => setShowPassword(p => !p)}
              className="absolute right-1 top-1/2 flex h-9 -translate-y-1/2 items-center rounded-lg px-3 font-mono text-eyebrow uppercase text-ink-muted transition-colors hover:text-ink-high"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          {password && (
            <div className="mt-3 flex items-center gap-3">
              <div className="flex h-1 flex-1 gap-1">
                {[0, 1, 2, 3].map(i => (
                  <span
                    key={i}
                    className={`h-full flex-1 rounded-full transition-colors ${
                      i < strength.score ? strength.color : 'bg-edge'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono text-eyebrow uppercase text-ink-muted">{strength.label}</span>
            </div>
          )}
        </div>

        <div>
          <Label htmlFor="confirm">Confirm password</Label>
          <Input
            id="confirm"
            type={showPassword ? 'text' : 'password'}
            name="confirm-password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="Type it again"
          />
        </div>

        <TosCheckbox checked={tosAccepted} onChange={setTosAccepted} />

        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={newsletterOptIn}
            onChange={e => setNewsletterOptIn(e.target.checked)}
            className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-edge bg-void accent-[var(--color-amber)]"
          />
          <span className="text-small leading-relaxed text-ink-muted">
            Send me <span className="text-ink-body">IRIS Dispatch</span>, our build-in-public
            newsletter, every two weeks. Unsubscribe anytime.
          </span>
        </label>

        {error && <ErrorNote>{error}</ErrorNote>}

        <Submit loading={loading} loadingLabel="Creating account">
          Create account
        </Submit>
      </form>

      <p className="mt-7 text-small text-ink-muted">
        Already have an account?{' '}
        <Link href={loginHref} className="text-amber underline underline-offset-2 transition-colors hover:text-amber/80">
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}

export default function Signup() {
  return (
    // The fallback matters: SignupForm uses useSearchParams(), which opts this page
    // out of static prerendering, so the fallback is the HTML the server sends. An
    // empty one meant a blank dark screen until the JS bundle hydrated, with no
    // heading for a visitor or a crawler. See SignupSkeleton.
    <Suspense fallback={<SignupSkeleton />}>
      <SignupForm />
    </Suspense>
  )
}
