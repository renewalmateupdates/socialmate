export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { getSignedInUser } from '@/lib/mfa'
import { supabaseForRequest } from '@/lib/request-supabase'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { readySince } from '@/lib/reminder'
import { REMINDER } from '@/lib/reminder-platform'

/** The Instagram posts waiting for this person to post them, oldest first. */
export async function GET(request: Request) {
  const { supabase, bearer } = await supabaseForRequest(request)
  const { data: { user } } = await getSignedInUser(supabase, bearer)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data, error } = await getSupabaseAdmin().from('posts')
    .select('id, content, status, platforms, metadata')
    .eq('user_id', user.id).eq('status', 'draft').contains('platforms', [REMINDER]).order('created_at', { ascending: true }).limit(100)
  if (error) {
    console.error('[reminders] not read:', error.message)
    return NextResponse.json({ error: 'Your reminders could not be read. Try again in a moment.' }, { status: 500 })
  }
  const posts = (data ?? []).filter(p => readySince(p)).map(p => ({ id: p.id, content: (p.content ?? '').slice(0, 120) }))
  return NextResponse.json({ posts })
}
