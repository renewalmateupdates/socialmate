'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GOOGLE_WEB_CLIENT_ID, gisAllowedOrigin, randomNonce, sha256Hex } from '@/lib/google-id'
import { isAndroidApp } from '@/lib/native-app'

// Google Identity Services, loaded only on the sign-in pages (lib/google-id.ts).
type GisCredential = { credential?: string }
type GisApi = {
  accounts: {
    id: {
      initialize(opts: Record<string, unknown>): void
      renderButton(el: HTMLElement, opts: Record<string, unknown>): void
    }
  }
}
declare global { interface Window { google?: GisApi } }

const GIS_SRC = 'https://accounts.google.com/gsi/client'
let gisLoad: Promise<void> | null = null
function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve()
  if (!gisLoad) {
    gisLoad = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = GIS_SRC
      s.async = true
      s.onload = () => resolve()
      s.onerror = () => { gisLoad = null; reject(new Error('gsi script failed')) }
      document.head.appendChild(s)
    })
  }
  return gisLoad
}

/**
 * Google's own button, which opens Google's window from this site so it names
 * SocialMate (lib/google-id.ts). Shows `fallback` (the old redirect button)
 * while loading, when `enabled` is false (the sign-up page before Terms is
 * ticked, so its refusal still works), in the Android app, on an origin the
 * client doesn't allow, or if Google's script fails to load.
 */
export default function GoogleIdButton({
  enabled,
  redirect,
  fallback,
  text = 'continue_with',
  onStart,
  onError,
}: {
  enabled: boolean
  redirect: string | null
  fallback: ReactNode
  text?: 'continue_with' | 'signin_with' | 'signup_with'
  onStart?: () => void
  onError: (message: string) => void
}) {
  const holder = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const live = useRef({ redirect, onStart, onError })
  useEffect(() => { live.current = { redirect, onStart, onError } })

  useEffect(() => {
    if (!enabled) return
    if (isAndroidApp(navigator.userAgent, window) || !gisAllowedOrigin(window.location.origin)) return
    let gone = false
    const rawNonce = randomNonce()
    Promise.all([loadGis(), sha256Hex(rawNonce)])
      .then(([, hashed]) => {
        if (gone || !holder.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: GOOGLE_WEB_CLIENT_ID,
          nonce: hashed,
          ux_mode: 'popup',
          // Classic popup, not Chrome's FedCM dialog: pressing the button with FedCM closed Chrome outright in testing (Dec 16).
          use_fedcm_for_button: false,
          callback: async ({ credential }: GisCredential) => {
            if (!credential) { live.current.onError('Google sign-in was cancelled.'); return }
            live.current.onStart?.()
            setBusy(true)
            try {
              const res = await fetch('/api/auth/google', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ credential, nonce: rawNonce, redirect: live.current.redirect }),
              })
              const json = await res.json().catch(() => ({}))
              if (!res.ok || typeof json.next !== 'string') {
                live.current.onError(json.error || 'Google sign-in did not go through. Try again.')
                setBusy(false)
                return
              }
              // A full load, like the old redirect: the app reads the new session afresh.
              window.location.assign(json.next)
            } catch {
              live.current.onError('Network error. Try again.')
              setBusy(false)
            }
          },
        })
        const width = Math.min(400, Math.max(200, Math.round(holder.current.parentElement?.clientWidth ?? 320)))
        window.google.accounts.id.renderButton(holder.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular',
          text, logo_alignment: 'center', width,
        })
        setReady(true)
      })
      .catch(err => console.warn('[google-id] falling back to redirect sign-in:', err))
    return () => { gone = true; setReady(false) }
  }, [enabled, text])

  return (
    <div className="relative">
      <div
        ref={holder}
        className={ready && enabled && !busy ? 'flex min-h-[44px] w-full justify-center' : 'hidden'}
      />
      {busy && (
        <div className="flex w-full items-center justify-center gap-3 rounded-xl border border-edge py-3 text-small text-ink-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-edge border-t-ink-muted" />
          Signing in…
        </div>
      )}
      {!(ready && enabled) && !busy && fallback}
    </div>
  )
}
