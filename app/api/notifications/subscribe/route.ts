export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { MAX_PUSH_DEVICES } from '@/lib/web-push-send'
import { getSignedInUser } from '@/lib/mfa'

const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max

export async function POST(request: NextRequest) {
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
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const input = await request.json().catch(() => null)
  const subscription = input?.subscription

  // A push endpoint is an https address on the browser maker's push service, and the
  // two keys are short base64 strings. Anything else is not a browser subscription.
  if (
    !isText(subscription?.endpoint, 2048) || !subscription.endpoint.startsWith('https://') ||
    !isText(subscription?.keys?.p256dh, 256) || !isText(subscription?.keys?.auth, 256)
  ) {
    return NextResponse.json({ error: 'Invalid subscription object' }, { status: 400 })
  }

  // One row per device, and a limit on how many a person can keep. Sends read at most
  // MAX_PUSH_DEVICES rows, so a row past the limit would never get a message.
  const db = getSupabaseAdmin()
  const { data: existing, error: readError } = await db
    .from('push_subscriptions')
    .select('endpoint')
    .eq('user_id', user.id)
    .limit(MAX_PUSH_DEVICES + 1)
  if (readError) {
    console.error('Push subscribe: device count failed:', readError.message)
    return NextResponse.json({ error: 'Failed to save subscription' }, { status: 500 })
  }
  const otherDevices = (existing ?? []).filter(r => r.endpoint !== subscription.endpoint).length
  if (otherDevices >= MAX_PUSH_DEVICES) {
    return NextResponse.json({ error: 'Too many devices' }, { status: 409 })
  }

  const { error } = await db
    .from('push_subscriptions')
    .upsert(
      {
        user_id: user.id,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth_key: subscription.keys.auth,
      },
      { onConflict: 'endpoint' }
    )

  if (error) {
    console.error('Push subscribe error:', error.message)
    return NextResponse.json({ error: 'Failed to save subscription' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
