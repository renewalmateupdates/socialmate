// The one place that holds the web-push library and this site's VAPID keys.
// Both routes that send a push ask for their sender here.

import { SUPPORT_MAILTO } from './contact'
import type { PushSender } from './web-push-send'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const webpush = require('web-push')

/**
 * A sender signed with this site's VAPID keys, or null when the keys are missing
 * or malformed (setVapidDetails throws on both). The routes answer "Push is not
 * configured" for null instead of failing with a 500 nobody can read, and the
 * log line never carries a key.
 */
export function vapidSender(): PushSender | null {
  try {
    webpush.setVapidDetails(
      // Where a push service writes if this site misbehaves; socialmate.studio has no mailbox.
      process.env.VAPID_SUBJECT || SUPPORT_MAILTO,
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!
    )
  } catch (err) {
    console.error('[push] the VAPID keys are missing or malformed:', err instanceof Error ? err.message : 'unknown error')
    return null
  }
  return (target, payload) => webpush.sendNotification(target, payload)
}
