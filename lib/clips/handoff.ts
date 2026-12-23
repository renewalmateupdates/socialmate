// Carries a finished clip from the clip maker into Video Studio, the way
// lib/tool-image.ts carries a picture into Compose. It waits in this browser
// (IndexedDB), through signing up and connecting an account if need be, and
// nothing is uploaded until the person posts it.
export interface ClipHandoff { blob: Blob; name: string; caption: string; hashtags: string[]; savedAt: number }

export const CLIP_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const CLIP_MAX_BYTES = 500 * 1024 * 1024
/** Where "Post it" goes; /start works out signed in or not. */
export const START_FROM_CLIP = '/start?from=clip'

const DB = 'sm-clip', STORE = 'clip', KEY = 'waiting'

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

export async function saveHandoff(c: Omit<ClipHandoff, 'savedAt'>): Promise<boolean> {
  try { await run('readwrite', s => s.put({ ...c, savedAt: Date.now() }, KEY)); return true }
  catch (e) { console.warn('[clips] could not keep the clip', e); return false }
}

/** The waiting clip, left in place until Studio has really taken it. */
export async function waitingClip(): Promise<ClipHandoff | null> {
  try { return parseHandoff(await run('readonly', s => s.get(KEY))) } catch { return null }
}

export async function clearHandoff(): Promise<void> {
  try { await run('readwrite', s => s.delete(KEY)) } catch { /* storage blocked: nothing kept */ }
}
