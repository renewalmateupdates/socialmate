export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { inngest } from '@/lib/inngest'
import { verifyKickMessage } from '@/lib/kick'
import { kickChannelKey } from '@/lib/live-alerts'

// Kick webhook for go-live alerts (lib/kick.ts). Set as the app's webhook URL
// in kick.com/settings/developer. Every message is checked against Kick's
// public key before it is read; a stream start goes to the same live-alert
// job as Twitch (lib/inngest-live-alerts.ts), with a `kick:` channel id.
export async function POST(req: NextRequest) {
  const raw = await req.text()
  const messageId = req.headers.get('kick-event-message-id')
  const ok = await verifyKickMessage({
    id:        messageId,
    timestamp: req.headers.get('kick-event-message-timestamp'),
    signature: req.headers.get('kick-event-signature'),
  }, raw)
  if (!ok) return new NextResponse('Invalid signature', { status: 403 })

  if (req.headers.get('kick-event-type') !== 'livestream.status.updated') return new NextResponse(null, { status: 204 })

  let body: { broadcaster?: { user_id?: number; username?: string; channel_slug?: string }; is_live?: boolean; title?: string; started_at?: string }
  try { body = JSON.parse(raw) } catch { return new NextResponse('Bad body', { status: 400 }) }

  // Only a stream starting is an alert; the same event fires when it ends.
  if (!body.is_live || !body.broadcaster?.user_id) return new NextResponse(null, { status: 204 })

  const streamId = `kick-${body.broadcaster.user_id}-${body.started_at ?? messageId}`
  try {
    await inngest.send({
      name: 'live-alert/online',
      // Kick's message id is its idempotency key, and the stream id stops a
      // second delivery of the same start from posting twice.
      id:   `live-alert-${streamId}`,
      data: {
        broadcasterId: kickChannelKey(String(body.broadcaster.user_id)),
        login:         body.broadcaster.channel_slug ?? '',
        name:          body.broadcaster.username ?? body.broadcaster.channel_slug ?? '',
        streamId,
        startedAt:     body.started_at ?? null,
      },
    })
  } catch (err) {
    console.error('[kick-webhook] queueing the alert failed:', err instanceof Error ? err.message : err)
    // Kick retries a failed delivery, so ask it to.
    return new NextResponse('Try again', { status: 500 })
  }
  return new NextResponse(null, { status: 204 })
}
