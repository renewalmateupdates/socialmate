'use client'
import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { useReportWebVitals } from 'next/web-vitals'
import { isInternalDevice } from '@/lib/internal-device'

function send(body: Record<string, unknown>) {
  if (isInternalDevice()) return
  const text = JSON.stringify(body)
  try {
    // A beacon outlives the page, which matters for the speed: it is only known as someone leaves.
    if (navigator.sendBeacon?.('/api/visit', new Blob([text], { type: 'application/json' }))) return
    void fetch('/api/visit', { method: 'POST', body: text, keepalive: true }).catch(() => {})
  } catch { /* counting never gets in anyone's way */ }
}

// One object per page load, outside React: Next keeps the first callback it is given.
const speed: Record<string, number> = {}
const keepVital = (metric: { name: string; value: number; navigationType?: string }) => {
  // Moving between pages in the app isn't a page load.
  if (metric.navigationType !== 'soft-navigation') speed[metric.name.toLowerCase()] = metric.value
}

/** Our own count of visits and page speed. See lib/visits.ts for what is and isn't kept. */
export default function VisitCounter() {
  const path = usePathname()
  const last = useRef<string | null>(null)
  useReportWebVitals(keepVital)

  useEffect(() => {
    if (!path || path === last.current) return
    const first = last.current === null
    last.current = path
    // Only the first page of a visit came from somewhere else.
    send({ path, ...(first && { from: document.referrer, tag: new URLSearchParams(window.location.search).get('utm_source') }) })
  }, [path])

  useEffect(() => {
    // A page opened in a tab nobody was looking at paints whenever it is looked at.
    if (document.visibilityState === 'hidden') return
    const opened = window.location.pathname
    let sent = false
    const leave = () => {
      if (sent || document.visibilityState !== 'hidden') return
      sent = true
      const { ttfb, fcp, lcp, inp, cls } = speed
      send({ path: opened, speed: { ttfb, fcp, lcp, inp, cls } })
    }
    // On window, so the measuring code, which listens on document, has finished first.
    window.addEventListener('visibilitychange', leave)
    return () => window.removeEventListener('visibilitychange', leave)
  }, [])

  return null
}
