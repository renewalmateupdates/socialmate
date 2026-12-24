export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'

async function getUser() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cs) => cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
      },
    }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  return { user, supabase }
}

/** The memory is keyed by project alone, so the project has to be theirs first. */
async function ownsProject(projectId: string, userId: string): Promise<boolean> {
  const { data, error } = await getSupabaseAdmin()
    .from('soma_projects')
    .select('id')
    .eq('id', projectId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) console.warn('[soma/memory] project lookup failed:', error.message)
  return !!data
}

// GET /api/soma/projects/[id]/memory
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id: projectId } = await params
  if (!(await ownsProject(projectId, user.id))) return NextResponse.json({ error: 'Project not found' }, { status: 404 })

  const { data: memory, error } = await getSupabaseAdmin()
    .from('soma_project_memory')
    .select('*')
    .eq('project_id', projectId)
    .maybeSingle()
  if (error) console.warn('[soma/memory] read failed:', error.message)

  return NextResponse.json({ memory: memory ?? null })
}

// DELETE /api/soma/projects/[id]/memory — clear/reset SOMA's memory for this project
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user } = await getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id: projectId } = await params
  if (!(await ownsProject(projectId, user.id))) return NextResponse.json({ error: 'Project not found' }, { status: 404 })

  const { error } = await getSupabaseAdmin().from('soma_project_memory').delete().eq('project_id', projectId)
  if (error) {
    console.error('[soma/memory] clear failed:', error.message)
    return NextResponse.json({ error: 'Could not clear the memory. Try again.' }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
