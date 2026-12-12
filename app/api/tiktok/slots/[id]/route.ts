export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { isOpenSlot } from '@/lib/tiktok-slots'

// Deletes a TikTok slot that is still waiting for its video. A slot holds no
// video and used no monthly or pack video (lib/tiktok-slots.ts), so there is
// nothing to give back and no file to remove.
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } },
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const db = getSupabaseAdmin()
  const { data: row, error } = await db
    .from('tiktok_posts')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) {
    console.warn('[tiktok/slots] read failed:', error.message)
    return NextResponse.json({ error: 'Could not read that TikTok.' }, { status: 500 })
  }
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!isOpenSlot(row)) {
    return NextResponse.json({ error: 'That TikTok already has its video. Cancel it from the Queue instead.' }, { status: 400 })
  }

  // Only while it is still a slot, so a video added a moment ago is never deleted.
  const { error: delErr } = await db
    .from('tiktok_posts')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .eq('status', 'draft')
    .is('video_url', null)
  if (delErr) {
    console.warn('[tiktok/slots] delete failed:', delErr.message)
    return NextResponse.json({ error: 'Could not delete that. Try again.' }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}
