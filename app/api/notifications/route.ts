export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'

function getSupabase() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: async () => (await cookies()).getAll(),
        setAll: async (cookiesToSet) => {
          const store = await cookies()
          cookiesToSet.forEach(({ name, value, options }) => store.set(name, value, options))
        },
      },
    }
  )
}

// GET — fetch last 50 notifications for the current user
export async function GET() {
  const supabase = getSupabase()
  const { data: { user } } = await getSignedInUser(supabase)
  // Return empty list (not 401) so polling never inflates the Vercel error rate
  if (!user) return NextResponse.json({ notifications: [] })

  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, title, message, data, is_read, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Normalize to the shape NotificationBell expects
  const notifications = (data ?? []).map((n: any) => ({
    id:         n.id,
    type:       n.type,
    // The bell shows these on two lines. A row with no title leads with its message.
    title:      n.title || n.message || '',
    message:    n.title ? (n.message || null) : null,
    // Writers standardised on data.href (lib/notify.ts). action_url is the
    // older spelling, still read so notifications written before the switch
    // keep their links.
    action_url: n.data?.href ?? n.data?.action_url ?? null,
    read:       n.is_read ?? false,
    created_at: n.created_at,
  }))

  return NextResponse.json({ notifications })
}

// PATCH — mark one or all notifications as read
export async function PATCH(req: NextRequest) {
  const supabase = getSupabase()
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) // PATCH requires auth

  const body = await req.json()
  const { id, all, markAllRead } = body

  if (all || markAllRead) {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  if (id) {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id)
      .eq('user_id', user.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  }

  return NextResponse.json({ error: 'Provide id or markAllRead: true' }, { status: 400 })
}
