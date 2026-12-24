export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { Resend } from 'resend'
import { requireAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { REPLY_TO, logIfRejected } from '@/lib/mail'
import { getSignedInUser } from '@/lib/mfa'
import { escapeHtml } from '@/lib/iris-email'
import { FORM_FULL, formRoom, typed, typedEmail, typedLine } from '@/lib/open-forms'
function getResend() { return new Resend(process.env.RESEND_API_KEY!) }

// ── GET — admin fetch all feedback ─────────────────────────────────────────
export async function GET(_req: NextRequest) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: items, error } = await getSupabaseAdmin()
    .from('feedback')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ feedback: items ?? [] })
}

// ── PATCH — admin clears an item, or puts it back ─────────────────────────
// Cleared is answered with no reply: replied_at set and reply_message empty.
// The message stays on file, and one that was really replied to is left alone.
export async function PATCH(req: NextRequest) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id, cleared } = await req.json().catch(() => ({}))
  if (typeof id !== 'string' || typeof cleared !== 'boolean') return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

  const { data, error } = await getSupabaseAdmin()
    .from('feedback')
    .update({ replied_at: cleared ? new Date().toISOString() : null, replied_by: cleared ? admin.email ?? null : null })
    .eq('id', id)
    .is('reply_message', null)
    .select('id')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Not found, or already replied to' }, { status: 404 })
  return NextResponse.json({ success: true })
}

// ── DELETE — admin delete a feedback item ─────────────────────────────────
export async function DELETE(req: NextRequest) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  const { error } = await getSupabaseAdmin()
    .from('feedback')
    .delete()
    .eq('id', id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

// ── POST — submit feedback ─────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)

  const body = await req.json().catch(() => ({}))
  const type = typedLine(body.type, 40)
  const message = typed(body.message, 10_000)

  if (!type || !message) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  }

  // The address they typed, so a reply can reach a visitor who isn't signed in
  // (or who wants it somewhere else); otherwise the account's.
  const from = typedEmail(body.email) ?? user?.email ?? null

  const room = await formRoom(getSupabaseAdmin(), 'feedback')
  if (!room.save) return NextResponse.json({ error: FORM_FULL }, { status: 429 })

  const { error } = await supabase.from('feedback').insert({
    user_id: user?.id ?? null,
    type,
    message,
    email: from,
  })

  if (error) {
    console.error('Feedback insert error:', error)
    return NextResponse.json({ error: 'Failed to save feedback' }, { status: 500 })
  }

  // Email + push notification — non-fatal, never block the user response.
  // What a visitor typed goes in as text, never as markup.
  if (room.email) try {
    await logIfRejected('api/feedback:notify', getResend().emails.send({
      from: 'SocialMate <hello@socialmate.studio>',
      replyTo: REPLY_TO,
      to: 'renewalmate.updates@gmail.com',
      subject: `[${type.toUpperCase()}] New feedback from ${from ?? 'anonymous'}`,
      html: `
        <p><strong>Type:</strong> ${escapeHtml(type)}</p>
        <p><strong>From:</strong> ${escapeHtml(from ?? 'no address')}${user ? '' : ' (not signed in)'}</p>
        <p><strong>Message:</strong></p>
        <blockquote style="border-left:3px solid #f59e0b;padding-left:12px;margin:12px 0;color:#374151">${escapeHtml(message)}</blockquote>
        <p><a href="https://socialmate.studio/admin/feedback">View in Admin</a></p>
      `,
    }))
  } catch (emailErr) {
    console.error('Feedback email notification failed:', emailErr)
  }

  // Push notification to admin push subscriptions
  try {
    const { data: adminSettings } = await getSupabaseAdmin()
      .from('user_settings')
      .select('user_id')
      .eq('is_admin', true)
      .limit(5)

    const adminIds = (adminSettings ?? []).map((s: { user_id: string }) => s.user_id)
    if (adminIds.length > 0) {
      const { data: subs } = await getSupabaseAdmin()
        .from('push_subscriptions')
        .select('endpoint, p256dh, auth_key')
        .in('user_id', adminIds)

      if (subs && subs.length > 0) {
        const webpush = await import('web-push')
        webpush.setVapidDetails(
          'mailto:socialmatehq@gmail.com',
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
          process.env.VAPID_PRIVATE_KEY!
        )
        await Promise.allSettled(
          // There is no `subscription` column; the row IS the subscription,
          // split across endpoint / p256dh / auth_key. Selecting a column that
          // does not exist 400'd, so `subs` was null and admins have never been
          // pushed a feedback notification.
          subs.map((s: { endpoint: string; p256dh: string; auth_key: string }) =>
            webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } },
              JSON.stringify({
                title: `New ${type} feedback`,
                body: message.slice(0, 100),
                url: '/admin/feedback',
              })
            )
          )
        )
      }
    }
  } catch (pushErr) {
    console.error('Feedback push notification failed:', pushErr)
  }

  return NextResponse.json({ success: true })
}