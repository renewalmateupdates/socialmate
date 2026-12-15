import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { listAllAuthUsers, oldestFirst, selectAll } from '@/lib/supabase-paging'
import { lifecycleEmail } from '@/lib/lifecycle-emails'
import { REPLY_TO } from '@/lib/mail'
import { BULK_BATCH_SIZE, bulkSentLast24h, runBulkSend, sendOrThrow } from '@/lib/bulk-email'
import { isInternalEmail } from '@/lib/internal-accounts'
import { emailOptOutIds } from '@/lib/email-optouts'

// One-shot note, Dec 15, 2026: TikTok Studio can now send the same video to
// YouTube Shorts ("Also post to YouTube Shorts", lib/tiktok-youtube.ts). It goes
// to outside accounts that connected TikTok but not YouTube: the people who
// connected one platform and stopped, and who never saw why a scheduler beats
// posting in TikTok's own app (a Reddit suggestion, Joshua okayed the send).
//
// GET previews the audience. POST ?to=you@example.com sends one test copy and
// records nothing. POST with { confirm: CONFIRM } sends the next batch, inside
// the shared bulk cap (lib/bulk-email.ts). Anyone with a row for EVENT is
// skipped, so a re-POST reaches only people not yet sent.

export const maxDuration = 60

const SEND_INTERVAL_MS = 400

const EVENT = 'youtube_shorts_email'
const CONFIRM = 'send the youtube shorts note'
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
const SUBJECT = 'Your TikToks can go to YouTube Shorts too, from one upload'

interface Target { id: string; email: string; name: string }

function shortsHtml(name: string): string {
  return lifecycleEmail({
    headline: name ? `${name}, one upload can go to TikTok and YouTube Shorts now.` : 'One upload can go to TikTok and YouTube Shorts now.',
    paragraphs: [
      'You connected TikTok to SocialMate. As of today, TikTok Studio has an "Also post to YouTube Shorts" box: tick it, and the same video goes to YouTube at the same time, or at the time you schedule.',
      'To turn it on, connect your YouTube channel once on the Accounts page. It is free on every plan, up to 3 YouTube uploads a day and 30 a month.',
      'If anything about it does not work the way you expect, reply to this. It comes straight to me and I read every one.',
    ],
    ctaLabel: 'Connect YouTube',
    ctaHref: `${APP_URL}/accounts`,
    footnote: 'A one-off note because you connected TikTok to SocialMate. Reply "unsubscribe" and you will not get another.',
  })
}

async function audience(): Promise<{ targets: Target[]; alreadySent: number }> {
  const admin = getSupabaseAdmin()
  const [users, connectedRows, sent, optOut] = await Promise.all([
    listAllAuthUsers(admin),
    selectAll<{ user_id: string; platform: string }>('youtube-shorts-email: connected_accounts', () =>
      oldestFirst(admin.from('connected_accounts').select('user_id, platform'))),
    admin.from('usage_events').select('user_id').eq('event_type', EVENT),
    emailOptOutIds(admin),
  ])
  // A failed read must stop the send, not mail someone twice.
  if (sent.error) throw new Error('usage_events read failed: ' + sent.error.message)

  const platformsByUser = new Map<string, Set<string>>()
  for (const r of connectedRows) {
    const set = platformsByUser.get(r.user_id) ?? new Set<string>()
    set.add(r.platform)
    platformsByUser.set(r.user_id, set)
  }
  const hasBeenSent = new Set((sent.data ?? []).map(r => r.user_id))

  const targets: Target[] = []
  let alreadySent = 0
  for (const u of users) {
    if (!u.email || !u.email_confirmed_at || isInternalEmail(u.email) || optOut.has(u.id)) continue
    const platforms = platformsByUser.get(u.id)
    if (!platforms?.has('tiktok') || platforms.has('youtube')) continue
    if (hasBeenSent.has(u.id)) { alreadySent++; continue }
    targets.push({
      id: u.id,
      email: u.email,
      name: (u.user_metadata?.full_name as string | undefined)?.split(' ')[0]?.trim() || '',
    })
  }
  return { targets, alreadySent }
}

export async function GET() {
  if (!await requireAdmin()) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { targets, alreadySent } = await audience()
  return NextResponse.json({ wouldSend: targets.length, alreadySent, confirmWith: CONFIRM })
}

export async function POST(req: Request) {
  if (!await requireAdmin()) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const testTo = new URL(req.url).searchParams.get('to')
  if (testTo) {
    try {
      await sendOrThrow({ to: testTo, subject: `[TEST] ${SUBJECT}`, html: shortsHtml('') })
      return NextResponse.json({ test: true, sentTo: testTo, recorded: false, replyTo: REPLY_TO })
    } catch (e: any) {
      return NextResponse.json({ test: true, error: e?.message ?? 'send failed' }, { status: 500 })
    }
  }

  const body = await req.json().catch(() => ({}))
  if (body?.confirm !== CONFIRM) {
    return NextResponse.json({ error: `Refused. Send with { "confirm": "${CONFIRM}" }.` }, { status: 400 })
  }

  const { targets } = await audience()
  if (targets.length === 0) return NextResponse.json({ sent: 0, note: 'nobody eligible' })

  const admin = getSupabaseAdmin()
  let sentLast24h: number
  try {
    sentLast24h = await bulkSentLast24h(admin)
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), sent: 0 }, { status: 500 })
  }

  return NextResponse.json(await runBulkSend({
    label: 'youtube-shorts-email',
    targets,
    sentLast24h,
    batchSize: BULK_BATCH_SIZE,
    intervalMs: SEND_INTERVAL_MS,
    send: t => sendOrThrow({ to: t.email, subject: SUBJECT, html: shortsHtml(t.name) }),
    record: async t => {
      const { error } = await admin.from('usage_events').insert({ user_id: t.id, event_type: EVENT, metadata: {} })
      if (error) throw new Error(error.message)
    },
  }))
}
