'use client'
import { useEffect, useState } from 'react'

// After a one-month pass checkout, Stripe sends the buyer to
// /dashboard?pass_session=cs_... . This turns renewal off on that pass
// (/api/stripe/pass-confirm) and says when Pro ends. Reads the URL in an
// effect, not useSearchParams, so the dashboard still renders on the server.
export default function ProPassConfirm() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('pass_session')
    if (!id) return
    let tries = 0
    const run = async () => {
      tries++
      try {
        const res = await fetch('/api/stripe/pass-confirm', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
          body: JSON.stringify({ session_id: id }), keepalive: true,
        })
        const data = await res.json()
        if (res.ok && data.result !== 'pending') {
          const end = data.ends_at ? new Date(data.ends_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) : null
          setMsg(`Your Pro pass is active${end ? ` until ${end}` : ' for a month'}. It won't renew, so there's nothing to cancel.`)
          return
        }
      } catch { /* retried below */ }
      if (tries < 4) setTimeout(run, 3000)
      else setMsg('Your Pro pass is active for a month. It won\'t renew.')
    }
    run()
  }, [])
  if (!msg) return null
  return (
    <div className="mb-4 rounded-xl border border-jade/40 bg-jade/10 px-4 py-3 text-sm text-ink-body" role="status">
      {msg}
    </div>
  )
}
