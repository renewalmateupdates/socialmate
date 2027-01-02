'use client'
import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { Handshake } from 'lucide-react'
import { SUPPORT_MAILTO } from '@/lib/contact'

const gold  = '#F59E0B'
const dark  = '#0a0a0a'
const border = '#222222'
const muted  = '#6b7280'

const never = () => () => {}

export default function DeclinedPage() {
  const token = useSyncExternalStore(never, () => new URLSearchParams(window.location.search).get('token'), () => null)
  const [done, setDone]   = useState(false)
  const [busy, setBusy]   = useState(false)
  const [error, setError] = useState<string | null>(null)

  const decline = async () => {
    setBusy(true); setError(null)
    const res = await fetch('/api/partners/invite-respond', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }).catch(() => null)
    if (res?.ok) setDone(true)
    else setError('That did not go through. Please try again.')
    setBusy(false)
  }

  // Opening the link declines nothing: mail scanners open links.
  if (token && !done) {
    const button = { display: 'block', width: '100%', minHeight: 44, padding: '11px 24px', borderRadius: 10, fontSize: 14, fontWeight: 700, fontFamily: 'inherit', textDecoration: 'none', boxSizing: 'border-box', marginBottom: 12 } as const
    return (
      <div style={{ minHeight: '100vh', background: dark, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ maxWidth: 440, width: '100%', textAlign: 'center' }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: '#f1f1f1', margin: '0 0 12px' }}>Turn down the partner invite?</h1>
          <p style={{ fontSize: 14, color: '#9ca3af', lineHeight: 1.7, margin: '0 0 24px' }}>The invite link stops working if you do.</p>
          {error && <p role="alert" style={{ fontSize: 13, color: '#f87171', margin: '0 0 16px' }}>{error}</p>}
          <Link href={`/partners?token=${encodeURIComponent(token)}`} style={{ ...button, background: gold, color: '#000' }}>Accept it instead</Link>
          <button type="button" onClick={decline} disabled={busy} style={{ ...button, background: 'transparent', border: `1px solid ${border}`, color: '#9ca3af', cursor: 'pointer' }}>{busy ? 'One moment...' : 'Yes, turn it down'}</button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: dark, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ maxWidth: 440, textAlign: 'center' }}>
        <Handshake size={42} strokeWidth={1.5} color={gold} style={{ marginBottom: 16 }} />
        <h1 style={{ fontSize: 22, fontWeight: 800, color: '#f1f1f1', margin: '0 0 12px', letterSpacing: '-0.02em' }}>
          No worries, it's all good!
        </h1>
        <p style={{ fontSize: 14, color: muted, lineHeight: 1.7, margin: '0 0 28px' }}>
          You've declined the SocialMate Partner Program invite — totally understood. If you ever change your mind, reach out and we'll set you up.
        </p>
        <a
          href={`${SUPPORT_MAILTO}?subject=Partner Program`}
          style={{
            display: 'block', padding: '11px 24px', borderRadius: 10,
            background: `rgba(245,158,11,0.1)`, border: `1px solid rgba(245,158,11,0.3)`,
            color: gold, fontSize: 14, fontWeight: 700, textDecoration: 'none', marginBottom: 12,
          }}
        >
          Change your mind? Reach out →
        </a>
        <Link href="/" style={{ display: 'block', fontSize: 13, color: muted, textDecoration: 'none' }}>
          Back to SocialMate
        </Link>
      </div>
    </div>
  )
}
