import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Writes each platform's post id to the post the moment that platform takes it.
 *
 * They used to be written once, after every platform had finished. A publish cut
 * off partway left no trace of the platforms that already had the post, so
 * sending it again would have put it there twice. With the ids on the row, the
 * next pass and the Retry button both skip those platforms (sentPlatformIds).
 *
 * Writes go one after another, each holding every id so far, so two platforms
 * landing together can't overwrite each other. A failed write is logged and never
 * turns a sent post into a failed one; `finish` tries once more.
 */
export function sentIdSaver(db: SupabaseClient, postId: string, already: Record<string, string> = {}) {
  const ids: Record<string, string> = { ...already }
  let last: Promise<void> = Promise.resolve()
  let saved = true

  const write = (): Promise<void> => {
    const soFar = { ...ids }
    last = last.then(async () => {
      try {
        const { error } = await db.from('posts').update({ platform_post_ids: soFar }).eq('id', postId)
        if (error) throw new Error(error.message)
        saved = true
      } catch (err) {
        saved = false
        console.warn(`[publish] could not save the ids of post ${postId}:`, err instanceof Error ? err.message : err)
      }
    })
    return last
  }

  return {
    save: (platform: string, id: string): Promise<void> => { ids[platform] = id; return write() },
    finish: async (): Promise<void> => { await last; if (!saved) await write() },
    /** Every id so far, those from before included. */
    all: () => ({ ...ids }),
  }
}
