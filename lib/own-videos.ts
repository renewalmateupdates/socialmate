import type { SupabaseClient } from '@supabase/supabase-js'
import { INTERNAL_EMAILS } from '@/lib/internal-accounts'
import { filesStillNeeded, pathsIn, postIsOver, readMediaUse, type MediaUse } from '@/lib/media-in-use'
import { ownsMediaPath } from '@/lib/media-paths'
import { listAllAuthUsers } from '@/lib/supabase-paging'

/**
 * Our own videos, deleted three days after they went out (Dec 24, 2026).
 *
 * Supabase's free plan holds 1 GB of files, on average over a month, and past it
 * can refuse every request the site makes. Most of what was stored was our own
 * promo videos, and the next month was heading for 1.12 GB. Without the ones
 * already posted it is 0.79.
 *
 * Only the accounts in INTERNAL_EMAILS. A customer's file is never deleted for room.
 */
export function ownVideosDone(ours: Set<string>, use: MediaUse, now: number = Date.now()): string[] {
  const needed = filesStillNeeded(use, now), done = new Set<string>()
  for (const post of use.posts) {
    if (!ours.has(post.user_id) || !postIsOver(post, now)) continue
    for (const path of pathsIn(post.media_urls)) {
      if (!needed.has(path) && ownsMediaPath(post.user_id, path) && /\.(mp4|mov|m4v|webm)$/i.test(path)) done.add(path)
    }
  }
  return Array.from(done)
}

/** Finds them and deletes the ones still stored. The posts themselves stay in the history. */
export async function removeOwnPostedVideos(db: SupabaseClient, now: number = Date.now()): Promise<{ removed: number }> {
  const [users, use] = await Promise.all([listAllAuthUsers(db), readMediaUse(db)])
  const ours = new Set(users.filter(u => INTERNAL_EMAILS.includes((u.email ?? '').toLowerCase())).map(u => u.id))
  const done = ownVideosDone(ours, use, now)

  // Only what is still there, or the same names would be asked for every day for good.
  const media = db.storage.from('media')
  const stored = new Set<string>()
  for (const folder of Array.from(new Set(done.map(path => path.slice(0, path.lastIndexOf('/')))))) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await media.list(folder, { limit: 1000, offset })
      if (error) throw new Error(`[own-videos] could not list files: ${error.message}`)
      for (const file of data) stored.add(`${folder}/${file.name}`)
      if (data.length < 1000) break
    }
  }
  const paths = done.filter(path => stored.has(path)).slice(0, 1000)
  if (paths.length === 0) return { removed: 0 }
  const { error } = await media.remove(paths)
  if (error) throw new Error(`[own-videos] storage remove failed: ${error.message}`)
  return { removed: paths.length }
}
