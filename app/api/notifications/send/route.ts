// NOTE: This route requires:
//   npm install web-push
//   npm install --save-dev @types/web-push
//
// Required environment variables:
//   NEXT_PUBLIC_VAPID_PUBLIC_KEY  — generate with: npx web-push generate-vapid-keys
//   VAPID_PRIVATE_KEY             — server-side only
//   VAPID_SUBJECT                 — optional; defaults to the support address (lib/contact.ts)
//   INTERNAL_SECRET               — shared secret for server-to-server calls

export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { isFeatureEnabled, featurePausedMessage } from '@/lib/feature-flag-check'
import { deliverPush, deliveryAnswer } from '@/lib/web-push-send'
import { vapidSender } from '@/lib/web-push-server'
import { isQuietFor } from '@/lib/quiet-hours'

export async function POST(request: NextRequest) {
  if (!(await isFeatureEnabled('push_notifications'))) {
    return NextResponse.json({ error: featurePausedMessage('Push notifications') }, { status: 503 })
  }
  // Protect this endpoint — callable with either the internal secret or the Inngest CRON_SECRET
  const secret = request.headers.get('x-internal-secret')
  const internalKey = request.headers.get('x-internal-key')
  const validSecret = (secret && secret === process.env.INTERNAL_SECRET)
  const validInternalKey = (internalKey && internalKey === process.env.CRON_SECRET)
  if (!validSecret && !validInternalKey) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const input = await request.json().catch(() => null)
  const { user_id, title, body: msgBody, url, tag } = input ?? {}

  if (!user_id || !title) {
    return NextResponse.json({ error: 'user_id and title are required' }, { status: 400 })
  }

  const send = vapidSender()
  if (!send) {
    return NextResponse.json({ error: 'Push is not configured' }, { status: 500 })
  }

  // Do Not Disturb (Settings, Scheduling). The notification still shows under
  // the bell; only the push is held back. A failed read sends it.
  if (await isQuietFor(getSupabaseAdmin(), user_id, new Date())) return NextResponse.json({ sent: 0, skipped: 'quiet_hours' })

  // Every device the person turned push on for, not just one; expired ones are removed.
  const payload = JSON.stringify({ title, body: msgBody || '', url: url || '/dashboard', tag: tag || 'socialmate' })
  const { status, body } = deliveryAnswer(await deliverPush(getSupabaseAdmin(), send, user_id, payload))
  return NextResponse.json(body, { status })
}
