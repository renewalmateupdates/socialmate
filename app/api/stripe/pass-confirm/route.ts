export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { stripe } from '@/lib/stripe'
import { getSignedInUser } from '@/lib/mfa'
import { endPassRenewal } from '@/lib/pro-pass'

// Called by the dashboard when a pass buyer lands back from Checkout: turns
// renewal off on the pass they just bought (lib/pro-pass.ts). The daily sweep
// does the same for anyone who never lands back.
export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { session_id } = await req.json().catch(() => ({}))
  if (typeof session_id !== 'string' || !session_id.startsWith('cs_')) {
    return NextResponse.json({ error: 'Missing checkout session' }, { status: 400 })
  }
  try {
    const session = await stripe.checkout.sessions.retrieve(session_id, { expand: ['subscription'] })
    // The session must be this person's: never act on someone else's.
    if (session.metadata?.user_id !== user.id) return NextResponse.json({ error: 'Not your checkout' }, { status: 403 })
    const sub = session.subscription
    if (!sub || typeof sub === 'string') return NextResponse.json({ ok: true, result: 'pending' })
    const result = await endPassRenewal(stripe, sub)
    const endsAt = (sub as unknown as { current_period_end?: number }).current_period_end ?? sub.items?.data?.[0]?.current_period_end
    return NextResponse.json({ ok: true, result, ends_at: endsAt ? new Date(endsAt * 1000).toISOString() : null })
  } catch (err) {
    console.error('[pass-confirm] failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Could not confirm the pass yet' }, { status: 502 })
  }
}
