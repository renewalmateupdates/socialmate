import { NextRequest, NextResponse } from 'next/server'
import { inngest } from '@/lib/inngest'
import { failPost } from '@/lib/publish/outcome'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/**
 * Called by the scheduled job when a publish gave no answer it could use. A post
 * that reached a platform before that is recorded as sent, and one that is
 * already settled is left alone, so a second call never emails twice.
 */
export async function POST(request: NextRequest) {
  const internalKey = request.headers.get('x-internal-key')
  if (!internalKey || internalKey !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { postId } = await request.json()
  if (!postId) return NextResponse.json({ error: 'postId required' }, { status: 400 })

  try {
    // The job writes its own notice, so this one only emails.
    const status = await failPost(getSupabaseAdmin(), postId, event => inngest.send(event), { notice: false })
    return NextResponse.json({ success: true, status, ...(status === 'left' && { skipped: true }) })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[posts/fail]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
