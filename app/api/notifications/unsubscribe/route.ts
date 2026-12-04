export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'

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

  // Turning push off in one browser removes that browser's row. A page that sends no
  // endpoint (one opened before this change) still removes every device, as it always did.
  const input = await request.json().catch(() => null)
  const endpoint = typeof input?.endpoint === 'string' && input.endpoint ? input.endpoint : null

  let removal = getSupabaseAdmin()
    .from('push_subscriptions')
    .delete()
    .eq('user_id', user.id)
  if (endpoint) removal = removal.eq('endpoint', endpoint)
  const { error } = await removal

  if (error) {
    console.error('Push unsubscribe error:', error.message)
    return NextResponse.json({ error: 'Failed to remove subscription' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
