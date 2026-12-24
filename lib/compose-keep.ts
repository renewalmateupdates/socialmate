// What someone is writing in Compose and has not saved, kept in this browser tab.
//
// Compose asks for the words first and where they go second, so people write a
// post and then leave to connect an account. Leaving used to lose it: they came
// back to an empty box (Dec 24, 2026).
//
// sessionStorage, not localStorage: it belongs to one tab and is gone when the
// tab closes, so nothing stays behind on a shared computer. The account and the
// workspace are kept with the words, because one tab can sign out and in as
// someone else, and one client's post must never turn up in another's.
//
// Once the words are saved as a draft only its id is kept, so there is never a
// second copy to go out of date.
//
// The parsing is pure and tested (scripts/test-compose-first-visit.mjs); the
// storage wrappers never throw, because private windows and blocked storage are
// common.

export interface KeptPost {
  userId: string
  workspaceId: string | null
  text: string
  media: string[]
  /** Set when "Connect an account" saved the words as a draft first. */
  draftId: string | null
  savedAt: number
}

const KEY = 'sm_compose_kept'
/** A day. A tab left open for a week should not greet someone with last week's post. */
export const KEPT_TTL_MS = 24 * 60 * 60 * 1000
export const KEPT_MAX_CHARS = 50_000

type Owner = { userId: string; workspaceId: string | null }

/** What gets stored, or null when there is nothing worth keeping. */
export function makeKept(owner: Owner, post: { text: string; media?: string[]; draftId?: string | null }, now = Date.now()): KeptPost | null {
  const draftId = post.draftId ?? null
  if (!owner.userId || (!draftId && !post.text.trim())) return null
  return {
    userId: owner.userId,
    workspaceId: owner.workspaceId,
    text: draftId ? '' : post.text.slice(0, KEPT_MAX_CHARS),
    media: draftId ? [] : (post.media ?? []).filter(u => /^https:\/\//.test(u)),
    draftId,
    savedAt: now,
  }
}

/** Reads a stored value back, refusing anything malformed, old, or someone else's. */
export function parseKept(raw: string | null, owner: Owner, now = Date.now()): KeptPost | null {
  if (!raw) return null
  try {
    const k = JSON.parse(raw) as Partial<KeptPost>
    if (!owner.userId || k.userId !== owner.userId) return null
    if ((k.workspaceId ?? null) !== owner.workspaceId) return null
    if (typeof k.savedAt !== 'number' || now - k.savedAt > KEPT_TTL_MS || k.savedAt > now + 60_000) return null
    const draftId = typeof k.draftId === 'string' && k.draftId ? k.draftId : null
    const text = typeof k.text === 'string' ? k.text : ''
    if (!draftId && !text.trim()) return null
    const media = Array.isArray(k.media) ? k.media.filter((u): u is string => typeof u === 'string') : []
    return { userId: k.userId, workspaceId: k.workspaceId ?? null, text, media, draftId, savedAt: k.savedAt }
  } catch {
    return null
  }
}

export function keepPost(owner: Owner, post: { text: string; media?: string[]; draftId?: string | null }): void {
  const kept = makeKept(owner, post)
  if (!kept) return
  try { window.sessionStorage.setItem(KEY, JSON.stringify(kept)) } catch { /* blocked storage: as before, nothing is kept */ }
}

export function keptPost(owner: Owner): KeptPost | null {
  try { return parseKept(window.sessionStorage.getItem(KEY), owner) } catch { return null }
}

export function forgetPost(): void {
  try { window.sessionStorage.removeItem(KEY) } catch { /* nothing was kept */ }
}
