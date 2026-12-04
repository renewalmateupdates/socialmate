export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { startCooling } from '@/lib/platform-jail'
import { getSignedInUser } from '@/lib/mfa'

export async function POST() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (s) => s.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        ),
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Fetch platform_user_id BEFORE deleting
  const { data: accountRow } = await supabase
    .from('connected_accounts')
    .select('platform_user_id')
    .eq('user_id', user.id)
    .eq('platform', 'tiktok')
    .maybeSingle()
  const platformUserId = accountRow?.platform_user_id ?? null

  const { error } = await supabase
    .from('connected_accounts')
    .delete()
    .eq('user_id', user.id)
    .eq('platform', 'tiktok')

  if (error) {
    console.error('[TikTok disconnect] Error:', error)
    return NextResponse.json({ error: 'Failed to disconnect' }, { status: 500 })
  }

  // Start the 45-day pause. It stops a different SocialMate user picking this
  // account up; the owner can reconnect at any time (lib/platform-jail.ts).
  if (platformUserId) await startCooling('tiktok', platformUserId)

  return NextResponse.json({ success: true })
}
