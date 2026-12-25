import type { SupabaseClient } from '@supabase/supabase-js'
import { oldestFirst, selectAll } from '@/lib/supabase-paging'

/**
 * Which stored files something may still ask for.
 *
 * One file can be in several places: a TikTok, and the YouTube post made from the
 * same video. Whoever is done with a file asks here before deleting it, or the
 * other post fails at its time with nothing to send.
 */
export type PostWithMedia = {
  id: string; user_id: string; status: string | null; published_at: string | null; media_urls: unknown
  evergreen: boolean | null; is_recurring: boolean | null; is_template: boolean | null
}
export type TiktokVideo = { id: string; status: string | null; scheduled_at: string | null; created_at: string; video_url: string | null; video_storage_path: string | null }
export type LibraryItem = { id: string; url: string | null; storage_path: string | null }
export type MediaUse = { posts: PostWithMedia[]; tiktok: TiktokVideo[]; library: LibraryItem[] }

/** How long after it went out a post may still want its file. */
export const DONE_AFTER_MS = 3 * 24 * 60 * 60 * 1000
const longAgo = (at: string | null, now: number) => now - Date.parse(at ?? '') > DONE_AFTER_MS // no date is not long ago

/** Where a public address keeps its file in the media bucket. */
function pathOf(url: string): string | null {
  const found = /(?:\/object\/public\/media\/|\/api\/tiktok\/video\/)([^?#]+)/.exec(url)
  if (!found) return null
  try { return decodeURIComponent(found[1]) } catch { return null }
}

/** The stored files among a post's media. */
export const pathsIn = (media: unknown): string[] =>
  [media].flat().map(m => (typeof m === 'string' ? pathOf(m) : null)).filter((p): p is string => p !== null)

/** Out everywhere, for good. One that failed anywhere can be retried, and these three kinds are posted again. */
export const postIsOver = (post: PostWithMedia, now: number): boolean =>
  post.status === 'published' && longAgo(post.published_at, now) && !post.evergreen && !post.is_recurring && !post.is_template

export function filesStillNeeded({ posts, tiktok, library }: MediaUse, now: number = Date.now()): Set<string> {
  const needed = new Set<string>()
  const need = (...paths: (string | null)[]) => { for (const path of paths) if (path) needed.add(path) }
  for (const item of library) need(item.storage_path, ...pathsIn(item.url))
  for (const post of posts) if (!postIsOver(post, now)) need(...pathsIn(post.media_urls))
  for (const t of tiktok) {
    const over = (t.status === 'published' || t.status === 'in_drafts') && longAgo(t.scheduled_at ?? t.created_at, now)
    if (!over) need(t.video_storage_path, ...pathsIn(t.video_url))
  }
  return needed
}

/** Everything that points at a stored file: one person's, or everyone's. Throws when a read fails. */
export async function readMediaUse(db: SupabaseClient, userId?: string): Promise<MediaUse> {
  const whose = userId ? { user_id: userId } : {}
  const [posts, tiktok, library] = await Promise.all([
    selectAll<PostWithMedia>('posts with media', () => oldestFirst(db.from('posts')
      .select('id, user_id, status, published_at, media_urls, evergreen, is_recurring, is_template').not('media_urls', 'is', null).match(whose))),
    selectAll<TiktokVideo>('tiktok_posts', () => oldestFirst(db.from('tiktok_posts')
      .select('id, status, scheduled_at, created_at, video_url, video_storage_path').match(whose))),
    selectAll<LibraryItem>('media_items', () => oldestFirst(db.from('media_items').select('id, url, storage_path').match(whose))),
  ])
  return { posts, tiktok, library }
}
