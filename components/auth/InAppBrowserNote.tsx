'use client'

import { useSyncExternalStore } from 'react'
import { inAppBrowser } from '@/lib/device-class'

const APP_NAMES: Record<string, string> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  snapchat: 'Snapchat',
}

const neverChanges = () => () => {}

/**
 * Google refuses to sign people in inside most apps' built-in browsers, and its
 * error page gives no way back. Say so above the button, and only there: the
 * server and an ordinary browser render nothing.
 */
export default function InAppBrowserNote() {
  const app = useSyncExternalStore(neverChanges, () => inAppBrowser(navigator.userAgent), () => null)
  if (!app) return null
  return (
    <p role="status" className="mb-3 rounded-xl border border-amber/40 bg-amber/10 px-4 py-3 text-small leading-relaxed text-ink-body">
      Google may block sign-in inside {APP_NAMES[app] ?? 'this app'}&apos;s browser. Use the menu to open this page in
      Safari or Chrome, or use your email below.
    </p>
  )
}
