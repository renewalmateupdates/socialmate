export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { disconnectAccount } from '@/lib/disconnect-account'
import { getSignedInUser } from '@/lib/mfa'

/** POST { accountId }: disconnect one social account, whatever the platform. */
export async function POST(request: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: list => list.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { accountId } = await request.json().catch(() => ({}))
  if (typeof accountId !== 'string' || !accountId) return NextResponse.json({ error: 'accountId is required' }, { status: 400 })

  const result = await disconnectAccount(supabase, user.id, accountId)
  return result.ok ? NextResponse.json({ success: true }) : NextResponse.json({ error: result.error }, { status: result.status })
}
