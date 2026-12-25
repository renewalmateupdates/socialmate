'use client'
import { useState, useEffect, useRef, Suspense } from 'react'
import { supabase } from '@/lib/supabase'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { isDisposableEmail } from '@/lib/disposable-email-domains'
import { mayBeFirstPasswordSignIn, safeRedirectPath } from '@/lib/new-account'
import { isAndroidApp } from '@/lib/native-app'
import { claimLoginForward } from '@/lib/login-forward'
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/lib/contact'
import InAppBrowserNote from '@/components/auth/InAppBrowserNote'
import GoogleIdButton from '@/components/auth/GoogleIdButton'
import ResendConfirmation from '@/components/auth/ResendConfirmation'
import { useI18n } from '@/contexts/I18nContext'
import LoginSkeleton from './LoginSkeleton'
import AuthShell from '@/components/instrument/AuthShell'
import { Label, Input, ErrorNote, Submit } from '@/components/instrument/form'

/** What the sign-in page says when a sign-in link (app/auth/callback or app/auth/confirm) didn't work. */
const LINK_NOTES: Record<string, { title: string; body: string }> = {
  'other-browser': {
    title: 'Your account is ready.',
    body: "That link opened in a different browser from the one you started in, so you aren't signed in here yet. Sign in below to continue.",
  },
  'connect-elsewhere': {
    title: "You aren't signed in on this browser.",
    body: 'The app you were connecting sent you back to a different browser from the one you started in, so nothing was connected. Go back to that browser and press Connect again, or sign in here and connect from Accounts.',
  },
  failed: {
    title: "That link didn't sign you in.",
    body: "It may have expired or been used already. Sign in below, and if your email still needs confirming, we'll offer to send a new link.",
  },
}

function LoginInner() {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [magicSent, setMagicSent] = useState(false)
  const [mode, setMode] = useState<'password' | 'magic'>('password')
  // Signed up by email but never clicked the confirmation link. Supabase's own
  // text for this is just "Email not confirmed", with no way forward.
  const [unconfirmed, setUnconfirmed] = useState(false)

  // 2FA state
  const [mfaRequired, setMfaRequired] = useState(false)
  const [mfaFactorId, setMfaFactorId] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [mfaLoading, setMfaLoading] = useState(false)

  const router = useRouter()
  const searchParams = useSearchParams()
  // Only a path on this site: ?redirect=https://other.site used to send a
  // freshly signed-in person there (safeRedirectPath, lib/new-account.ts).
  const redirectTo = safeRedirectPath(searchParams.get('redirect')) ?? '/dashboard'
  // A sign-up from here should still end where they were headed (a team invite).
  const signupHref = redirectTo === '/dashboard' ? '/signup' : `/signup?redirect=${encodeURIComponent(redirectTo)}`
  // Set by app/auth/callback or app/auth/confirm when a link could not sign the
  // person in (failedLinkPath in lib/new-account.ts). It used to land them on a
  // bare form.
  const linkNote = LINK_NOTES[searchParams.get('link') ?? '']

  // Someone already signed in has nothing to sign in to: every "Sign in" link
  // on the site lands here, and they got an empty form. With 2FA on and no code
  // entered yet, ask for the code first, as the password form does.
  const [stillSignedIn, setStillSignedIn] = useState(false)
  // Set once the visitor starts signing in themselves, which then decides where they go.
  const signingInRef = useRef(false)
  useEffect(() => {
    let left = false
    const sendOn = async () => {
      const { data, error } = await supabase.auth.getUser()
      if (error && error.name !== 'AuthSessionMissingError') console.warn('[login] session check failed:', error.message)
      if (left || signingInRef.current || !data.user) return
      const [factors, level] = await Promise.all([
        supabase.auth.mfa.listFactors(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      ])
      if (left || signingInRef.current) return
      if (factors.error || level.error) {
        console.warn('[login] 2FA check failed:', (factors.error ?? level.error)?.message)
        return
      }
      const totp = factors.data.totp.find(f => f.status === 'verified')
      if (totp && level.data.currentLevel !== 'aal2') {
        setMfaFactorId(totp.id)
        setMfaRequired(true)
        return
      }
      if (claimLoginForward(() => window.sessionStorage)) router.replace(redirectTo)
      else setStillSignedIn(true)
    }
    // The 2FA level check throws on a token it can't read. Either way, the form stays.
    sendOn().catch(err => console.warn('[login] session check failed:', err))
    return () => { left = true }
  }, [router, redirectTo])

  const handleGoogleLogin = async () => {
    signingInRef.current = true
    setGoogleLoading(true)
    setError('')
    // Inside the Android app only, Google answers through the app's own link,
    // which MainActivity turns back into /auth/callback in the app's WebView.
    // Any other Android browser can't open that link (lib/native-app.ts).
    const inAndroidApp = isAndroidApp(navigator.userAgent, window)
    const callbackUrl = inAndroidApp
      ? 'studio.socialmate.app://auth/callback'
      : redirectTo && redirectTo !== '/dashboard'
        ? `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}`
        : `${window.location.origin}/auth/callback`
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl },
    })
    if (error) { setError(error.message); setGoogleLoading(false) }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) { setError('Enter your email'); return }
    if (mode === 'password' && !password) { setError('Enter your password'); return }
    signingInRef.current = true
    setLoading(true)
    setError('')
    setUnconfirmed(false)

    if (mode === 'magic') {
      if (isDisposableEmail(email)) { setError('Disposable email addresses are not allowed.'); setLoading(false); return }
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        // Carried to /auth/confirm by the template's {{ .RedirectTo }} (linkRedirect).
        options: redirectTo && redirectTo !== '/dashboard'
          ? { emailRedirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}` }
          : undefined,
      })
      if (error) { setError(error.message); setLoading(false); return }
      setMagicSent(true)
      setLoading(false)
      return
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        const notConfirmed = error.code === 'email_not_confirmed' || /email not confirmed/i.test(error.message)
        setUnconfirmed(notConfirmed)
        setError(
          notConfirmed ? 'Confirm your email first. We sent you a link when you signed up.'
          : error.message === 'Invalid login credentials'
            // A Google account has no password, so this is all it ever gets here.
            ? 'Wrong email or password. If you joined with Google, use Continue with Google above.'
          : error.message
        )
        setLoading(false)
        return
      }

      if (data?.user) {
        // Check if 2FA is required
        const { data: factors } = await supabase.auth.mfa.listFactors()
        const totpFactor = factors?.totp?.find(f => f.status === 'verified')
        if (totpFactor) {
          setMfaFactorId(totpFactor.id)
          setMfaRequired(true)
          setLoading(false)
          return
        }
        // Password sign-in never reaches app/auth/callback, which is where
        // login tracking lives, so it has to be recorded here. Fire and forget:
        // analytics must not delay or block getting into the app. The one
        // exception is a brand-new account, whose first sign-in can land here
        // when its confirmation link opened in another browser: the response
        // carries onboarding's TikTok lead cookie, so wait for it, 2 s at most.
        // keepalive: it finishes even though the page is about to be replaced.
        const tracked = fetch('/api/auth/track-login', { method: 'POST', keepalive: true }).catch(() => {})
        if (mayBeFirstPasswordSignIn(data.user)) {
          await Promise.race([tracked, new Promise(resolve => setTimeout(resolve, 2000))])
        }
        // A full load: the providers in the root layout read once, while this
        // browser was still signed out, and router.push kept that (the sidebar
        // showed a placeholder workspace on Free until a reload).
        window.location.assign(redirectTo)
      }
    } catch {
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  const handleMfaVerify = async () => {
    if (mfaCode.length !== 6) { setError('Enter the 6-digit code'); return }
    setMfaLoading(true)
    setError('')

    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId })
    if (challengeError || !challenge) {
      setError(challengeError?.message || 'Challenge failed')
      setMfaLoading(false)
      return
    }

    const { error } = await supabase.auth.mfa.verify({
      factorId: mfaFactorId,
      challengeId: challenge.id,
      code: mfaCode,
    })

    if (error) {
      setError('Incorrect code — try again')
      setMfaLoading(false)
      return
    }

    // The 2FA path returns early above the password path's tracking call, so it
    // needs its own — otherwise enabling 2FA would quietly stop counting you.
    // keepalive: it finishes even though the page is about to be replaced.
    void fetch('/api/auth/track-login', { method: 'POST', keepalive: true }).catch(() => {})
    // A full load, not router.push: everything that read this account before
    // the code was entered got nothing back (lib/mfa.ts), and the providers
    // in the root layout only read once.
    window.location.assign(redirectTo)
  }

  // ── 2FA challenge screen ──
  if (mfaRequired) {
    return (
      <AuthShell
        headline="Two-factor authentication"
        sub="Open your authenticator app and enter the six-digit code."
      >
        <form className="space-y-5" onSubmit={e => { e.preventDefault(); void handleMfaVerify() }}>
          <div>
            <Label htmlFor="mfa">Code</Label>
            <input
              id="mfa"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={mfaCode}
              onChange={e => setMfaCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              autoFocus
              className="w-full rounded-xl border border-edge bg-void px-4 py-4 text-center font-mono text-2xl tracking-[0.4em] text-ink-high transition-colors placeholder:text-ink-faint focus:border-amber focus:outline-none"
            />
          </div>

          {error && <ErrorNote>{error}</ErrorNote>}

          <button
            type="submit"
            disabled={mfaLoading || mfaCode.length !== 6}
            className="tap flex w-full items-center justify-center gap-2.5 rounded-xl bg-amber py-3.5 text-small font-semibold text-void transition-colors hover:bg-amber/90 disabled:opacity-50"
          >
            {mfaLoading && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-void/30 border-t-void" />
            )}
            Verify
          </button>

          <button
            type="button"
            onClick={() => { setMfaRequired(false); setMfaCode(''); setError('') }}
            className="text-small text-ink-muted transition-colors hover:text-ink-high"
          >
            Back to sign in
          </button>

          <p className="text-small text-ink-muted">
            Lost your authenticator app? Email{' '}
            <a href={SUPPORT_MAILTO} className="text-ink-high underline underline-offset-2">{SUPPORT_EMAIL}</a>{' '}
            from your account&apos;s address and we&apos;ll help you back in.
          </p>
        </form>
      </AuthShell>
    )
  }

  // ── Magic link sent screen ──
  if (magicSent) {
    return (
      <AuthShell headline="Check your inbox" sub="We sent you a one-click sign-in link.">
        <div className="rounded-2xl border border-edge bg-panel p-6">
          <p className="font-mono text-eyebrow uppercase text-ink-muted">Sent to</p>
          <p className="mt-2 font-mono text-mono text-ink-high">{email}</p>
          <p className="mt-5 text-small leading-relaxed text-ink-muted">
            Open the link on any device and you&apos;ll be signed in. No password needed.
            If it hasn&apos;t arrived in a few minutes, check your spam folder.
          </p>
        </div>

        <button
          onClick={() => { setMagicSent(false); setMode('password') }}
          className="mt-6 text-small text-ink-muted transition-colors hover:text-ink-high"
        >
          Use a password instead
        </button>
      </AuthShell>
    )
  }

  // ── Main login screen ──
  return (
    <AuthShell
      headline={t('login.headline')}
      sub={t('login.subheadline')}
      altHref={signupHref}
      altLabel={t('login.sign_up')}
    >
      {linkNote && (
        <div role="status" className="mb-6 rounded-xl border border-edge bg-panel px-4 py-3">
          <p className="text-small font-medium text-ink-high">{linkNote.title}</p>
          <p className="mt-1 text-small leading-relaxed text-ink-muted">{linkNote.body}</p>
        </div>
      )}

      {stillSignedIn && (
        <div role="status" className="mb-6 rounded-xl border border-edge bg-panel px-4 py-3">
          <p className="text-small text-ink-muted">
            You&apos;re already signed in on this browser.{' '}
            <Link href={redirectTo} className="text-amber underline underline-offset-2 transition-colors hover:text-amber/80">
              Continue
            </Link>
          </p>
        </div>
      )}

      <InAppBrowserNote />

      <GoogleIdButton
        enabled={true}
        redirect={redirectTo && redirectTo !== '/dashboard' ? redirectTo : null}
        text="signin_with"
        onStart={() => { signingInRef.current = true; setError('') }}
        onError={setError}
        fallback={
          <button
            onClick={handleGoogleLogin}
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
            {t('login.google_cta')}
          </button>
        }
      />

      <div className="my-7 flex items-center gap-4">
        <span className="h-px flex-1 bg-edge" />
        <span className="font-mono text-eyebrow uppercase text-ink-faint">{t('login.or')}</span>
        <span className="h-px flex-1 bg-edge" />
      </div>

      {/* Segmented control. Mono labels, no emoji — this is a control, not decoration. */}
      <div className="mb-6 flex gap-1 rounded-xl border border-edge bg-panel p-1">
        {([
          { key: 'password', label: 'Password' },
          { key: 'magic',    label: 'Magic link' },
        ] as const).map(opt => (
          <button
            key={opt.key}
            onClick={() => { setMode(opt.key); setError('') }}
            aria-pressed={mode === opt.key}
            className={`flex-1 rounded-lg py-2 font-mono text-eyebrow uppercase transition-colors ${
              mode === opt.key
                ? 'bg-raised text-ink-high'
                : 'text-ink-muted hover:text-ink-high'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleLogin} className="space-y-5">
        <div>
          <Label htmlFor="email">{t('login.email_label')}</Label>
          <Input
            id="email"
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={e => { setEmail(e.target.value); setUnconfirmed(false) }}
            placeholder="you@example.com"
            autoFocus
          />
        </div>

        {mode === 'password' && (
          <div>
            <div className="flex items-baseline justify-between">
              <Label htmlFor="password">{t('login.password_label')}</Label>
              <Link
                href="/forgot-password"
                className="text-small text-ink-muted transition-colors hover:text-ink-high"
              >
                {t('login.forgot_password')}
              </Link>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Your password"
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
          </div>
        )}

        {mode === 'magic' && (
          <div className="rounded-xl border border-edge bg-panel px-4 py-3">
            <p className="text-small text-ink-muted">
              We&apos;ll email you a one-click sign-in link. No password needed.
            </p>
          </div>
        )}

        {error && <ErrorNote>{error}</ErrorNote>}
        {unconfirmed && (
          <ResendConfirmation
            email={email}
            redirect={redirectTo !== '/dashboard' ? redirectTo : undefined}
            label="Send the link again"
          />
        )}

        <Submit
          loading={loading}
          loadingLabel={mode === 'magic' ? t('login.sending') : t('login.signing_in')}
        >
          {mode === 'magic' ? t('login.send_magic_link') : t('login.sign_in_cta')}
        </Submit>
      </form>

      <p className="mt-7 text-small text-ink-muted">
        {t('login.no_account')}{' '}
        <Link href={signupHref} className="text-amber underline underline-offset-2 transition-colors hover:text-amber/80">
          {t('login.sign_up')}
        </Link>
      </p>

      <p className="mt-4 text-small text-ink-faint">
        {t('signup.tos_i_agree')}{' '}
        <Link href="/terms" className="underline transition-colors hover:text-ink-muted">{t('signup.tos_terms')}</Link>
        {' '}{t('signup.and')}{' '}
        <Link href="/privacy" className="underline transition-colors hover:text-ink-muted">{t('signup.privacy')}</Link>
      </p>
    </AuthShell>
  )
}

export default function Login() {
  return (
    // The fallback matters: LoginInner uses useSearchParams(), which opts this
    // page out of static prerendering. With an empty fallback the server sent
    // BLANK HTML for /login and nothing painted until the JS bundle hydrated —
    // a 20s white screen on slow mobile networks (Speed Insights RES 33).
    // A static skeleton fallback prerenders into the HTML and paints instantly.
    <Suspense fallback={<LoginSkeleton />}>
      <LoginInner />
    </Suspense>
  )
}
