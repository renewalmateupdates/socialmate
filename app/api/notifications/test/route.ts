export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { deliverPush, deliveryAnswer } from '@/lib/web-push-send'
import { vapidSender } from '@/lib/web-push-server'
import { getSignedInUser } from '@/lib/mfa'

export async function POST() {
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

  const send = vapidSender()
  if (!send) {
    return NextResponse.json({ error: 'Push is not configured' }, { status: 500 })
  }

  const payload = JSON.stringify({
    title: 'SocialMate',
    body: 'Push notifications are working!',
    url: '/settings?tab=Notifications',
    tag: 'test',
  })

  // The answer says how many devices took it, so Settings can tell the person.
  const { status, body } = deliveryAnswer(await deliverPush(getSupabaseAdmin(), send, user.id, payload))
  return NextResponse.json(body, { status })
}
