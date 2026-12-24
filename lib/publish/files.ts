import { RetryablePublishError } from './retry'

/**
 * The files on a post, read for the platforms that need them uploaded.
 *
 * A picture is part of the post: when one can't be read or a platform refuses
 * it, that platform fails with the reason. Until Dec 24, 2026 the post went out
 * without its picture and nobody was told.
 */

const READ_MS = 30_000
/** How long a file stays in memory for the other platforms getting the same post. */
const KEEP_MS = 20_000

const reads = new Map<string, Promise<unknown>>()

/**
 * Reads a file once however many platforms want it. Each used to download its
 * own copy, so a 50 MB video to five platforms was 250 MB out of storage.
 */
export function readOnce<T>(key: string, read: () => Promise<T>): Promise<T> {
  const running = reads.get(key) as Promise<T> | undefined
  if (running) return running
  const reading = read()
  reads.set(key, reading)
  reading.then(
    () => {
      const timer: unknown = setTimeout(() => reads.delete(key), KEEP_MS)
      ;(timer as { unref?: () => void }).unref?.()
    },
    () => reads.delete(key),
  )
  return reading
}

const unreadable = (what: string) => new RetryablePublishError(`The ${what} on this post could not be read just now, so this was not sent.`)

/** Opens a stored file. Only a file that is gone is worth telling the person to add again. */
export async function openFile(url: string, what: 'video' | 'picture'): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(READ_MS) })
  } catch {
    throw unreadable(what)
  }
  if (res.ok) return res
  if (res.status >= 500 || res.status === 429) throw unreadable(what)
  throw new Error(`The ${what} on this post could not be read (HTTP ${res.status}). Add it again, then press Retry.`)
}

/** What openFile opened, read to the end. */
export async function bytesOf(res: Response, what: 'video' | 'picture'): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return new Uint8Array(await res.arrayBuffer())
  } catch {
    throw unreadable(what)
  }
}

export type FetchedImage = { bytes: Uint8Array<ArrayBuffer>; contentType: string; ext: string }

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' }

export function fetchImage(url: string): Promise<FetchedImage> {
  return readOnce(url, async () => {
    const res = await openFile(url, 'picture')
    const said = (res.headers.get('content-type') || '').split(';')[0].trim()
    const named = TYPES[url.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '']
    // Storage often answers application/octet-stream; trust the name then.
    const contentType = said.startsWith('image/') ? said : named
    if (!contentType || said === 'text/html') {
      throw new Error('A picture on this post is no longer an image file. Add it again, then press Retry.')
    }
    return { bytes: await bytesOf(res, 'picture'), contentType, ext: contentType.split('/')[1].replace('jpeg', 'jpg').split('+')[0] }
  })
}

const mb = (bytes: number) => (bytes / 1_000_000).toFixed(1).replace(/\.0$/, '')

/** Refuses a picture a platform would refuse, before anything is uploaded. */
export function checkImageSize(image: FetchedImage, platform: string, maxBytes: number): void {
  if (image.bytes.byteLength <= maxBytes) return
  throw new Error(`A picture on this post is ${mb(image.bytes.byteLength)} MB and ${platform} takes up to ${mb(maxBytes)} MB. Attach a smaller one, or untick ${platform}.`)
}
