import type { SupabaseClient } from '@supabase/supabase-js'
import { platformDisplayName } from '@/lib/connected-platforms'
import { notConfirmed } from './retry'

/** A note that takes longer than this doesn't hold the post up. */
const NOTE_MS = 5_000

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
 *
 * `starting` is the half before it (Dec 25, 2026). A server that died while a
 * platform was taking a post left nothing behind, and the backup sent it again.
 * So the post first says, under its reasons, that this platform never confirmed
 * it. The id, or the real outcome, takes that back a second later.
 */
export function sentIdSaver(db: SupabaseClient, postId: string, already: Record<string, string> = {}, reasons: Record<string, string> = {}) {
  const ids: Record<string, string> = { ...already }
  const errors: Record<string, string> = { ...reasons }
  let last: Promise<void> = Promise.resolve()
  let saved = true

  const write = (): Promise<void> => {
    const soFar = {
      ...(Object.keys(ids).length > 0 && { platform_post_ids: { ...ids } }),
      platform_errors: Object.keys(errors).length > 0 ? { ...errors } : null,
    }
    last = last.then(async () => {
      try {
        const { error } = await db.from('posts').update(soFar).eq('id', postId)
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
    starting: async (platform: string): Promise<void> => {
      errors[platform] = notConfirmed(platformDisplayName(platform))
      let timer: ReturnType<typeof setTimeout> | undefined
      await Promise.race([write(), new Promise<void>(go => { timer = setTimeout(go, NOTE_MS) })])
      clearTimeout(timer)
    },
    save: (platform: string, id: string): Promise<void> => { ids[platform] = id; delete errors[platform]; return write() },
    finish: async (): Promise<void> => { await last; if (!saved) await write() },
    /** Every id so far, those from before included. */
    all: () => ({ ...ids }),
  }
}
