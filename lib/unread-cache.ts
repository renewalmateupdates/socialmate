/**
 * The unread notification count, shared between a person's open tabs
 * (Nov 20, 2026).
 *
 * Since #817 each tab asks /api/notifications/count once a minute while it is
 * on screen. That still grows with how many tabs someone leaves open, not with
 * how many people use the app (two Reddit commenters said so the same day).
 * Now the tab that asks writes the answer to localStorage, and every other tab
 * uses it while it is fresh, and hears about it at once through the `storage`
 * event: about one request a minute per person, however many tabs.
 *
 * Pure helpers, no browser access, so scripts/test-unread-cache.mjs can load
 * them. hooks/useUnreadNotifications.ts does the reading and writing.
 */
export const UNREAD_CACHE_KEY = 'sm_unread_v1'

export type UnreadCacheEntry = { at: number; unread: number; uid: string }

/** The count stored under UNREAD_CACHE_KEY, if it is this person's and young enough. */
export function freshUnread(raw: string | null, uid: string, now: number, maxAgeMs: number): number | null {
  if (!raw || !uid) return null
  try {
    const e = JSON.parse(raw) as Partial<UnreadCacheEntry>
    if (e.uid !== uid || typeof e.unread !== 'number' || typeof e.at !== 'number') return null
    if (now - e.at < 0 || now - e.at >= maxAgeMs) return null
    return e.unread
  } catch {
    return null
  }
}

/** What to store after asking the server. */
export function unreadEntry(unread: number, uid: string, now: number): string {
  return JSON.stringify({ at: now, unread, uid } satisfies UnreadCacheEntry)
}

/** The count in a value another tab just stored, if it is this person's. */
export function unreadFromStored(raw: string | null, uid: string): number | null {
  if (!raw || !uid) return null
  try {
    const e = JSON.parse(raw) as Partial<UnreadCacheEntry>
    return e.uid === uid && typeof e.unread === 'number' ? e.unread : null
  } catch {
    return null
  }
}

/*
 * Pushed instead of polled (Nov 29, 2026). A Reddit commenter pointed out that
 * a once-a-minute poll still costs a request a minute that almost always finds
 * nothing new. The badge now listens to Supabase Realtime for this person's
 * notification rows and polls only as a safety net.
 *
 * Realtime can fail without saying so where anyone looks: a subscription to a
 * table Realtime isn't enabled for still reports SUBSCRIBED, and the refusal
 * arrives afterwards as a `system` message. The Dashboard, Drafts and the
 * sidebar listened to `posts` that way from March 2026 and never got an event.
 * So the badge keeps polling every minute until Postgres itself confirms the
 * subscription, and goes back to it on any error.
 */
export type UnreadMode = 'poll' | 'push'

/** How often to ask the server while Realtime is not confirmed. */
export const UNREAD_POLL_MS = 60_000
/** How often to ask once it is: a net for a dropped socket or a missed event. */
export const UNREAD_PUSH_POLL_MS = 15 * 60_000

export function unreadPollMs(mode: UnreadMode): number {
  return mode === 'push' ? UNREAD_PUSH_POLL_MS : UNREAD_POLL_MS
}

/**
 * What a Realtime `system` message says about a postgres_changes
 * subscription: 'push' once Postgres confirms it, 'poll' on an error, null for
 * anything else.
 */
export function modeFromSystem(msg: unknown): UnreadMode | null {
  if (!msg || typeof msg !== 'object') return null
  const { status, message, extension } = msg as { status?: unknown; message?: unknown; extension?: unknown }
  if (status === 'error') return 'poll'
  if (status === 'ok' && (extension === 'postgres_changes' || /postgres/i.test(String(message ?? '')))) return 'push'
  return null
}
