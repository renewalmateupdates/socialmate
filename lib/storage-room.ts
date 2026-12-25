import type { SupabaseClient } from '@supabase/supabase-js'
import { filesStillNeeded, readMediaUse, type PostWithMedia } from '@/lib/media-in-use'
import { mediaFolders } from '@/lib/media-paths'
import { PLAN_STORAGE_GB, resolveWorkspacePlan } from '@/lib/plan'
import { getTeamOwnerRoles } from '@/lib/team-workspaces'

/**
 * What one person has in storage, and whether one more file fits their plan.
 *
 * /pricing promises 1, 10 and 50 GB. Until Dec 25, 2026 only the Media Library
 * counted, in the browser, and only its own uploads: a file from Compose, Video
 * Studio or Create counted nowhere, and nothing stopped one account filling it all.
 */
export type StoredFile = { path: string; bytes: number; type: string; at: string }

const GB = 1024 ** 3
const PAGE = 1000

/** Every file in the person's folders. Throws when one can't be read. */
export async function storedFiles(db: SupabaseClient, userId: string): Promise<StoredFile[]> {
  const folders = await Promise.all(mediaFolders(userId).map(async folder => {
    const files: StoredFile[] = []
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await db.storage.from('media').list(folder, { limit: PAGE, offset })
      if (error) throw new Error(`storage list: ${error.message}`)
      for (const f of data) {
        if (!f.id) continue // a folder, not a file
        files.push({ path: `${folder}/${f.name}`, bytes: Number(f.metadata?.size) || 0, type: String(f.metadata?.mimetype ?? ''), at: f.created_at ?? '' })
      }
      if (data.length < PAGE) return files
    }
  }))
  return folders.flat()
}

/** The room a person has, in bytes: their own plan's, or the most any team they are on gives. */
export async function storageLimit(db: SupabaseClient, user: { id: string; email?: string }): Promise<number> {
  const teams = user.email ? Array.from((await getTeamOwnerRoles(db, user.email)).keys()) : []
  const plans = await Promise.all([user.id, ...teams].map(id => resolveWorkspacePlan(db, id)))
  return Math.max(...plans.map(plan => PLAN_STORAGE_GB[plan])) * GB
}

/** Why one more file doesn't fit, in words for the person, or null when it does. */
export async function whyNoRoom(db: SupabaseClient, user: { id: string; email?: string }, bytes: number): Promise<string | null> {
  try {
    const [files, limit] = await Promise.all([storedFiles(db, user.id), storageLimit(db, user)])
    if (files.reduce((sum, f) => sum + f.bytes, 0) + bytes <= limit) return null
    const upgrade = limit < PLAN_STORAGE_GB.agency * GB ? ', or move to a bigger plan' : ''
    return `Your plan holds ${limit / GB} GB of files and this one doesn't fit. Delete some in your Media Library${upgrade}.`
  } catch (err) {
    // A count that can't be made must not stop someone's post.
    console.error('[storage] could not count files:', err instanceof Error ? err.message : err)
    return null
  }
}

/** What would break without this file, in words for the person, or null. Throws when it can't tell. */
export async function whatNeeds(db: SupabaseClient, userId: string, path: string): Promise<string | null> {
  const url = db.storage.from('media').getPublicUrl(path).data.publicUrl
  const [own, anyone, page, campaigns] = await Promise.all([
    readMediaUse(db, userId),
    // A teammate's post can use it too.
    db.from('posts').select('id, user_id, status, published_at, media_urls, evergreen, is_recurring, is_template').overlaps('media_urls', [url]),
    db.from('bio_pages').select('id').eq('avatar_url', url).limit(1),
    db.from('campaigns').select('messages').eq('user_id', userId).neq('status', 'ended'),
  ])
  const failed = anyone.error ?? page.error ?? campaigns.error
  if (failed) throw new Error(failed.message)
  const posts = [...own.posts, ...(anyone.data as PostWithMedia[])]
  if (filesStillNeeded({ ...own, posts, library: [] }).has(path)) {
    return 'A post uses this file, and it is waiting, failed, or went out in the last 3 days. Delete that post first, or try again later.'
  }
  if (page.data?.length) return 'Your Link in Bio page uses this picture. Change it there first.'
  if (campaigns.data?.some(c => JSON.stringify(c.messages ?? '').includes(path))) return 'A campaign uses this picture. End the campaign or change its picture first.'
  return null
}
