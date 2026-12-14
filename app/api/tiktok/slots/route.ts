export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { resolveWorkspacePlan } from '@/lib/plan'
import { scheduleHorizonFor, scheduleWindowLabel } from '@/lib/post-limits'
import { TIKTOK_CAPTION_MAX } from '@/lib/tiktok-studio'
import { SLOT_MAX_OPEN, isOpenSlot, slotProblem, slotProblemMessage } from '@/lib/tiktok-slots'
import { recordFunnel } from '@/lib/usage'
import { inngest } from '@/lib/inngest'

// TikTok slots: a TikTok's caption and time, saved before its video exists
// (lib/tiktok-slots.ts says why and how a slot stays away from TikTok).
//   GET  -> the signed-in creator's slots still waiting for a video
//   POST -> save one: { caption, scheduled_at (ISO), workspace_id? }

async function signedIn() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } },
  )
  const { data: { user } } = await getSignedInUser(supabase)
  return user
}

/** This creator's slots, soonest first. Throws on a failed read. */
async function openSlots(userId: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('tiktok_posts')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'draft')
    .not('scheduled_at', 'is', null)
    .order('scheduled_at', { ascending: true })
    .limit(SLOT_MAX_OPEN + 5)
  if (error) throw new Error(error.message)
  return (data ?? []).filter(isOpenSlot)
}

export async function GET() {
  const user = await signedIn()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const slots = await openSlots(user.id)
    return NextResponse.json({
      slots: slots.map(s => ({
        id: s.id, caption: s.post_caption ?? '', scheduled_at: s.scheduled_at, workspace_id: s.workspace_id,
        missed: !!s.error_message,
      })),
    })
  } catch (err) {
    console.warn('[tiktok/slots] read failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Could not load your planned TikToks.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await signedIn()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const caption = typeof body.caption === 'string' ? body.caption.trim() : ''
  const scheduledAt = typeof body.scheduled_at === 'string' ? body.scheduled_at : null
  const workspaceId = typeof body.workspace_id === 'string' && body.workspace_id ? body.workspace_id : null

  // A TikTok account has to be connected for a slot to be worth anything.
  const db = getSupabaseAdmin()
  const { data: tiktok, error: tiktokErr } = await db
    .from('connected_accounts')
    .select('id')
    .eq('user_id', user.id)
    .eq('platform', 'tiktok')
    .limit(1)
  if (tiktokErr) {
    console.warn('[tiktok/slots] connection read failed:', tiktokErr.message)
    return NextResponse.json({ error: 'Could not check your TikTok connection. Try again.' }, { status: 500 })
  }
  if (!tiktok?.length) {
    return NextResponse.json({ error: 'Connect your TikTok account first.' }, { status: 400 })
  }

  let open: Awaited<ReturnType<typeof openSlots>>
  try {
    open = await openSlots(user.id)
  } catch (err) {
    console.warn('[tiktok/slots] read failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Could not save that. Try again.' }, { status: 500 })
  }

  const plan = await resolveWorkspacePlan(db, user.id, workspaceId)
  const now = new Date()
  const problem = slotProblem({
    caption,
    scheduledAt,
    now: now.getTime(),
    horizon: scheduleHorizonFor(plan, now).getTime(),
    openSlots: open.length,
  })
  if (problem) {
    return NextResponse.json({ error: slotProblemMessage(problem, scheduleWindowLabel(plan)), reason: problem }, { status: 400 })
  }

  const at = new Date(scheduledAt as string).toISOString()
  const { data: row, error: insertErr } = await db
    .from('tiktok_posts')
    .insert({
      user_id:      user.id,
      workspace_id: workspaceId,
      post_caption: caption.slice(0, TIKTOK_CAPTION_MAX),
      scheduled_at: at,
      status:       'draft',
    })
    .select('id')
    .single()
  if (insertErr || !row) {
    if (insertErr) console.error('[tiktok/slots] could not save the slot:', insertErr.message)
    return NextResponse.json({ error: 'Could not save that. Try again.' }, { status: 500 })
  }

  const from = typeof body.from === 'string' ? body.from.slice(0, 30) : undefined
  recordFunnel(db, user.id, 'tiktok_slot_saved', { lead_hours: Math.round((Date.parse(at) - now.getTime()) / 3_600_000), ...(from ? { from } : {}) })

  try {
    await inngest.send({ name: 'tiktok/slot-saved', data: { slotId: row.id, userId: user.id, scheduledAt: at } })
  } catch (err) {
    // The slot is saved either way; only the reminder is lost.
    console.warn('[tiktok/slots] reminder event failed:', err instanceof Error ? err.message : err)
  }

  return NextResponse.json({ success: true, slot: { id: row.id, caption, scheduled_at: at, workspace_id: workspaceId, missed: false } })
}
