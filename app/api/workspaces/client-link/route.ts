export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseForRequest } from '@/lib/request-supabase'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { resolveWorkspacePlan } from '@/lib/plan'
import { ownsWorkspace } from '@/lib/team-workspaces'
import { CLIENT_LINK_EVENT, clientLinkOf, clientPagePath, type ClientLink } from '@/lib/client-link'
import { typedLine } from '@/lib/open-forms'

/**
 * The owner's side of a client's page (lib/client-link.ts), for one client workspace.
 *   GET    ?workspaceId=                          the link, or null
 *   POST   { workspaceId, from, fresh }           makes one; `fresh` replaces it, so the old address stops working
 *   PATCH  { workspaceId, from?, approvals? }     changes the name shown, or whether posts wait for the client
 *   DELETE { workspaceId }                        turns it off
 */
const shown = (link: ClientLink | null) => link && {
  url: `${process.env.NEXT_PUBLIC_APP_URL}${clientPagePath(link.token)}`, from: link.from, approvals: link.approvals,
}
const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

type Caller = { db: SupabaseClient; userId: string; workspaceId: string; body: Record<string, unknown> }

async function withOwner(request: NextRequest, run: (c: Caller) => Promise<NextResponse>): Promise<NextResponse> {
  const { supabase, bearer } = await supabaseForRequest(request)
  const { data: { user } } = await getSignedInUser(supabase, bearer)
  if (!user) return refuse('Unauthorized', 401)
  const body = request.method === 'GET' ? {} : await request.json().catch(() => ({}))
  const workspaceId = request.method === 'GET' ? request.nextUrl.searchParams.get('workspaceId') : body?.workspaceId
  const db = getSupabaseAdmin()
  if (typeof workspaceId !== 'string' || !(await ownsWorkspace(db, user, workspaceId))) {
    return refuse('Only the owner of this workspace can share it with a client.', 403)
  }
  try {
    return await run({ db, userId: user.id, workspaceId, body: body ?? {} })
  } catch (err) {
    console.error('[client-link]', err instanceof Error ? err.message : err)
    return refuse('Something went wrong. Try again in a moment.', 500)
  }
}

/** Every row for the workspace, so no older address is left working. */
async function turnOff({ db, userId, workspaceId }: Caller) {
  const { error } = await db.from('usage_events').delete()
    .eq('user_id', userId).eq('event_type', CLIENT_LINK_EVENT).contains('metadata', { workspace_id: workspaceId })
  if (error) throw new Error(`delete failed: ${error.message}`)
}

export async function GET(request: NextRequest) {
  return withOwner(request, async c => NextResponse.json({ link: shown(await clientLinkOf(c.db, c.userId, c.workspaceId)) }))
}

export async function POST(request: NextRequest) {
  return withOwner(request, async c => {
    const { data: ws, error: wsError } = await c.db.from('workspaces').select('is_personal').eq('id', c.workspaceId).maybeSingle()
    if (wsError) throw new Error(wsError.message)
    if (!ws || ws.is_personal) return refuse('A client page needs a client workspace.', 400)
    if (await resolveWorkspacePlan(c.db, c.userId, c.workspaceId) === 'free') return refuse('Client pages come with Pro and Agency.', 403)

    const current = await clientLinkOf(c.db, c.userId, c.workspaceId)
    if (current && c.body.fresh !== true) return NextResponse.json({ link: shown(current) })
    const from = typedLine(c.body.from, 80) || current?.from
    if (!from) return refuse('Add the name your client knows you by.', 400)
    if (current) await turnOff(c)
    const { error } = await c.db.from('usage_events').insert({
      user_id: c.userId, event_type: CLIENT_LINK_EVENT,
      metadata: { workspace_id: c.workspaceId, from, approvals: current?.approvals ?? false },
    })
    if (error) throw new Error(`insert failed: ${error.message}`)
    return NextResponse.json({ link: shown(await clientLinkOf(c.db, c.userId, c.workspaceId)) })
  })
}

export async function PATCH(request: NextRequest) {
  return withOwner(request, async c => {
    const current = await clientLinkOf(c.db, c.userId, c.workspaceId)
    if (!current) return refuse('Make the link first.', 404)
    const from = typedLine(c.body.from, 80) || current.from
    const approvals = typeof c.body.approvals === 'boolean' ? c.body.approvals : current.approvals
    const { error } = await c.db.from('usage_events')
      .update({ metadata: { workspace_id: c.workspaceId, from, approvals } })
      .eq('id', current.token).eq('user_id', c.userId)
    if (error) throw new Error(`update failed: ${error.message}`)
    return NextResponse.json({ link: shown({ ...current, from, approvals }) })
  })
}

export async function DELETE(request: NextRequest) {
  return withOwner(request, async c => {
    await turnOff(c)
    return NextResponse.json({ link: null })
  })
}
