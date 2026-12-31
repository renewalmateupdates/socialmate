// Carries a finished clip from the clip maker into Video Studio, the way
// lib/tool-image.ts carries a picture into Compose. It waits in this browser
// (IndexedDB), through signing up and connecting an account if need be, and
// nothing is uploaded until the person posts it.
//
// Saving clips used to end at "Saved to your downloads". By Dec 31, 2026 nobody had
// ever carried one on to a post, and someone had just made twelve. Saved clips
// wait here too now, and Studio offers the next one after each post.
export interface ClipHandoff { blob: Blob; name: string; caption: string; hashtags: string[]; savedAt: number }

export const CLIP_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const CLIP_MAX_BYTES = 500 * 1024 * 1024
/** Where "Post it" goes; /start works out signed in or not. */
export const START_FROM_CLIP = '/start?from=clip'

const DB = 'sm-clip', STORE = 'clip', KEY = 'waiting', REST = 'rest'
/** More than this many, or this big together, and only the first ones wait. */
export const CLIPS_KEPT = 20
const KEPT_BYTES = 600 * 1024 * 1024

/** Refuses anything Studio would: not an MP4, empty, too big, or older than a week. */
export function parseHandoff(v: unknown, now = Date.now()): ClipHandoff | null {
  if (!v || typeof v !== 'object') return null
  const c = v as Partial<ClipHandoff>
  if (!(c.blob instanceof Blob) || c.blob.type !== 'video/mp4' || c.blob.size < 1024 || c.blob.size > CLIP_MAX_BYTES) return null
  if (typeof c.savedAt !== 'number' || now - c.savedAt > CLIP_TTL_MS || c.savedAt > now + 60_000) return null
  return {
    blob: c.blob, savedAt: c.savedAt,
    name: (typeof c.name === 'string' && c.name.replace(/[^\w .-]+/g, '').slice(0, 80)) || 'clip.mp4',
    caption: typeof c.caption === 'string' ? c.caption.slice(0, 2200) : '',
    hashtags: Array.isArray(c.hashtags) ? c.hashtags.filter((h): h is string => typeof h === 'string' && /^[\w]{1,60}$/.test(h)).slice(0, 8) : [],
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode), req = work(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}

/** The clips that fit, in order. Pure, for the test. */
export function clipsThatFit<T extends { blob: { size: number } }>(clips: T[], most = CLIPS_KEPT, bytes = KEPT_BYTES): T[] {
  const kept: T[] = []
  let total = 0
  for (const c of clips) {
    total += c.blob.size
    if (kept.length >= most || total > bytes) break
    kept.push(c)
  }
  return kept
}

/** Keeps clips to post one after another, in place of any that waited before. How many it kept. */
export async function saveHandoffs(clips: Omit<ClipHandoff, 'savedAt'>[]): Promise<number> {
  const savedAt = Date.now(), kept = clipsThatFit(clips).map(c => ({ ...c, savedAt }))
  if (!kept.length) return 0
  try {
    await run('readwrite', s => { s.put(kept.slice(1), REST); return s.put(kept[0], KEY) })
    return kept.length
  } catch (e) { console.warn('[clips] could not keep the clips', e); return 0 }
}

export async function saveHandoff(c: Omit<ClipHandoff, 'savedAt'>): Promise<boolean> {
  return (await saveHandoffs([c])) === 1
}

/** The waiting clip, left in place until Studio has really taken it. */
export async function waitingClip(): Promise<ClipHandoff | null> {
  try { return parseHandoff(await run('readonly', s => s.get(KEY))) } catch { return null }
}

async function rest(): Promise<ClipHandoff[]> {
  try {
    const all: unknown = await run('readonly', s => s.get(REST))
    return Array.isArray(all) ? all.map(c => parseHandoff(c)).filter((c): c is ClipHandoff => c !== null) : []
  } catch { return [] }
}

/** How many wait behind the one waitingClip() gives. */
export const clipsAfter = async (): Promise<number> => (await rest()).length

/** Brings the next clip forward to wait, so a reload in between doesn't lose it. */
export async function nextClip(): Promise<ClipHandoff | null> {
  const all = await rest()
  if (!all.length) return null
  try { await run('readwrite', s => { s.put(all.slice(1), REST); return s.put(all[0], KEY) }) } catch { return null }
  return all[0]
}

/** Studio has the clip. `all` also forgets the ones behind it. */
export async function clearHandoff(all = false): Promise<void> {
  try { await run('readwrite', s => { if (all) s.delete(REST); return s.delete(KEY) }) } catch { /* storage blocked: nothing kept */ }
}
