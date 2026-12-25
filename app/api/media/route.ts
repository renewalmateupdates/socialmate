export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { ownsMediaPath } from '@/lib/media-paths'
import { storageLimit, storedFiles, whatNeeds } from '@/lib/storage-room'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

async function whoIsCalling() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  return user
}

/** The Media Library: everything the person has stored, whichever page it came from, newest first. */
export async function GET() {
  const user = await whoIsCalling()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const db = getSupabaseAdmin()
  try {
    const [files, limit, named] = await Promise.all([
      storedFiles(db, user.id),
      storageLimit(db, user),
      selectAll<{ storage_path: string; filename: string }>('media_items', () =>
        oldestFirst(db.from('media_items').select('id, storage_path, filename').eq('user_id', user.id))),
    ])
    const names = new Map(named.map(n => [n.storage_path, n.filename]))
    return NextResponse.json({
      files: files.sort((a, b) => (a.at < b.at ? 1 : -1)).map(f => ({
        ...f, name: names.get(f.path) ?? null, url: db.storage.from('media').getPublicUrl(f.path).data.publicUrl,
      })),
      used: files.reduce((sum, f) => sum + f.bytes, 0),
      limit,
    })
  } catch (err) {
    console.error('[api/media] list failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Your files did not load. Refresh to try again.' }, { status: 500 })
  }
}

/** Deletes one of the person's own files, unless a post, a campaign or their page would break without it. */
export async function DELETE(request: NextRequest) {
  const user = await whoIsCalling()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const path = (await request.json().catch(() => null))?.path
  if (!ownsMediaPath(user.id, path)) return NextResponse.json({ error: 'That file is not in your library.' }, { status: 404 })

  const db = getSupabaseAdmin()
  try {
    const why = await whatNeeds(db, user.id, path)
    if (why) return NextResponse.json({ error: why }, { status: 409 })
    const { error } = await db.storage.from('media').remove([path])
    if (error) throw new Error(error.message)
  } catch (err) {
    console.error('[api/media] delete failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'That file was not deleted. Try again.' }, { status: 500 })
  }
  const { error } = await db.from('media_items').delete().eq('user_id', user.id).eq('storage_path', path)
  if (error) console.warn('[api/media] name not removed:', error.message)
  return NextResponse.json({ success: true })
}
