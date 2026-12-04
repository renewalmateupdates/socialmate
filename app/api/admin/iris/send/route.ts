import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { listAllAuthUsers, oldestFirst, selectAll } from '@/lib/admin-metrics'
import { buildIrisEmailHtml as buildHtml } from '@/lib/iris-email'
import { Resend } from 'resend'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { getSignedInUser } from '@/lib/mfa'

function getResend() { return new Resend(process.env.RESEND_API_KEY) }

export async function POST(req: Request) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cs) => cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
      },
    }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user || user.email !== 'socialmatehq@gmail.com') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const { subject, intro, whatShipped, realNumbers, whatsNext, closing, preview } = body

  if (!subject || !intro) {
    return NextResponse.json({ error: 'subject and intro are required' }, { status: 400 })
  }

  const admin = getSupabaseAdmin()

  // Determine edition number
  const { count } = await admin.from('iris_dispatches').select('*', { count: 'exact', head: true })
  const edition = (count ?? 0) + 1

  const bodyHtml = buildHtml({ edition, subject, intro, whatShipped: whatShipped ?? '', realNumbers: realNumbers ?? '', whatsNext: whatsNext ?? '', closing: closing ?? '', recipientEmail: undefined })

  // Preview mode — return HTML without sending
  if (preview) {
    return NextResponse.json({ html: bodyHtml, edition })
  }

  // Fetch all opted-in user IDs. Opted in BY DEFAULT: include true AND null —
  // .eq('iris_opt_in', true) silently drops legacy rows whose flag was never set.
  // Only an explicit false opts out.
  //
  // Both reads page (lib/admin-metrics.ts). One request returns at most 1,000
  // rows, so an unpaged read would quietly stop mailing everyone past that.
  let optins: { user_id: string }[]
  let authUsers: Awaited<ReturnType<typeof listAllAuthUsers>>
  try {
    ;[optins, authUsers] = await Promise.all([
      selectAll<{ user_id: string }>('user_settings', () => oldestFirst(admin
        .from('user_settings')
        .select('user_id')
        .or('iris_opt_in.eq.true,iris_opt_in.is.null'))),
      listAllAuthUsers(admin),
    ])
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }

  const optedInIds = new Set(optins.map(r => r.user_id))

  const emails = authUsers
    .filter(u => u.email && optedInIds.has(u.id))
    .map(u => u.email!)

  if (emails.length === 0) {
    return NextResponse.json({ error: 'No opted-in recipients found' }, { status: 400 })
  }

  // Persist dispatch record
  const { error: insertErr } = await admin.from('iris_dispatches').insert({
    edition,
    subject,
    intro,
    what_shipped: whatShipped ?? null,
    real_numbers: realNumbers ?? null,
    whats_next: whatsNext ?? null,
    closing: closing ?? null,
    body_html: bodyHtml,
    recipient_count: emails.length,
  })
  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 })
  }

  // Batch-send via Resend (max 100 per batch)
  const resend = getResend()
  let sent = 0
  const CHUNK = 100
  for (let i = 0; i < emails.length; i += CHUNK) {
    const chunk = emails.slice(i, i + CHUNK)
    try {
      // The automated weekly IRIS cron (irisAutoDispatch) already sets
      // replyTo; this manually-triggered admin send was missed in the Aug 30
      // "reply-to on every sender" sweep -- socialmate.studio has no mailbox,
      // so a reply to any of these went nowhere.
      // A refused batch comes back as `error`, it is not thrown.
      const { error } = await logIfRejected('admin iris send batch', resend.batch.send(chunk.map(to => ({
        from: 'Joshua @ SocialMate <noreply@socialmate.studio>',
        replyTo: REPLY_TO,
        to,
        subject,
        html: buildHtml({ edition, subject, intro, whatShipped: whatShipped ?? '', realNumbers: realNumbers ?? '', whatsNext: whatsNext ?? '', closing: closing ?? '', recipientEmail: to }),
      }))))
      if (!error) sent += chunk.length
    } catch (err) {
      console.error('IRIS batch send error:', err)
    }
  }

  return NextResponse.json({ ok: true, edition, sent, total: emails.length })
}
