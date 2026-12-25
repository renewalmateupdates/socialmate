import { randomUUID } from 'node:crypto'
import { createWriteStream, openAsBlob } from 'node:fs'
import { mkdir, readdir, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import type { ReadableStream as WebStream } from 'node:stream/web'
import { pipeline } from 'node:stream/promises'
import { openFile, readOnce, unreadable } from './files'
import { VIDEO_MAX_BYTES, boxAt, mp4Info, videoType, type Mp4Info } from './video'

/**
 * A post's video, kept on disk while it is sent (Dec 24, 2026).
 *
 * It was read whole into memory, and each platform then made copies of it: one
 * 50 MB video to one platform took 265 MB, and five posts in the same minute
 * took over 1 GB. Now every platform reads the same file a piece at a time.
 *
 * Its own file because it needs the server: Compose uses video.ts in the browser.
 */

const FOLDER = join(tmpdir(), 'socialmate-videos')
/** Longer than any publish takes, so no platform loses the file halfway. */
const DELETE_AFTER_MS = 150_000
/** A server that stopped before it could clean up leaves its files behind. */
const LEFT_BEHIND_MS = 15 * 60_000

const toMb = (n: number) => Math.round(n / 1024 / 1024)

class TooLarge extends Error {}

const paths = new WeakMap<Blob, string>()

/** Deletes a video from the disk now, for whoever knows nobody else is reading it. */
export async function dropVideo(file: Blob): Promise<void> {
  const path = paths.get(file)
  if (path) await rm(path, { force: true }).catch(() => {})
}

/**
 * The video, once for all the platforms getting it. Its `type` is the video's.
 * Send it or a slice of it; reading it whole puts it all back in memory.
 */
export function fetchVideo(url: string, maxBytes = VIDEO_MAX_BYTES): Promise<Blob> {
  return readOnce(`${maxBytes} ${url}`, () => readVideo(url, maxBytes))
}

async function readVideo(url: string, maxBytes: number): Promise<Blob> {
  const res = await openFile(url, 'video')
  const declared = Number(res.headers.get('content-length') || 0)
  if (declared > maxBytes) {
    await res.body?.cancel().catch(() => {})
    throw new TooLarge(`This video is ${toMb(declared)} MB. SocialMate sends videos up to ${toMb(maxBytes)} MB.`)
  }
  await mkdir(FOLDER, { recursive: true })
  await clearLeftBehind()

  const path = join(FOLDER, randomUUID())
  try {
    await save(res, path, maxBytes)
    const file = await openAsBlob(path, { type: videoType(url, res.headers.get('content-type')) })
    if (file.size === 0) throw new Error('the file is empty')
    paths.set(file, path)
    const timer: unknown = setTimeout(() => void rm(path, { force: true }), DELETE_AFTER_MS)
    ;(timer as { unref?: () => void }).unref?.()
    return file
  } catch (err) {
    await rm(path, { force: true })
    if (err instanceof TooLarge) throw err
    console.warn('[publish] a video could not be read:', err instanceof Error ? err.message : err)
    throw unreadable('video')
  }
}

/** Writes the answer to disk as it arrives, stopping as soon as it is over the limit. */
async function save(res: Response, path: string, maxBytes: number): Promise<void> {
  if (!res.body) throw new Error('the file is empty')
  let size = 0
  await pipeline(
    Readable.fromWeb(res.body as WebStream),
    async function* (pieces: AsyncIterable<Uint8Array>) {
      for await (const piece of pieces) {
        size += piece.byteLength
        if (size > maxBytes) throw new TooLarge(`This video is over ${toMb(maxBytes)} MB, the most SocialMate sends.`)
        yield piece
      }
    },
    createWriteStream(path, { flags: 'wx' }),
  )
}

async function clearLeftBehind(): Promise<void> {
  const names = await readdir(FOLDER).catch(() => [])
  await Promise.all(names.map(async name => {
    const path = join(FOLDER, name)
    const made = (await stat(path).catch(() => null))?.mtimeMs
    if (made && Date.now() - made > LEFT_BEHIND_MS) await rm(path, { force: true }).catch(() => {})
  }))
}

/** Far more than the index of a 50 MB video needs. */
const MAX_INDEX_BYTES = 8 * 1024 * 1024

/** mp4Info for a file on disk: finds the index and reads only that. */
export async function videoInfo(file: Blob): Promise<Mp4Info> {
  let at = 0
  while (at + 8 <= file.size) {
    const box = boxAt(new Uint8Array(await file.slice(at, at + 16).arrayBuffer()), 0, file.size - at)
    if (!box) return {}
    const [type, , size] = box
    if (type === 'moov') return size > MAX_INDEX_BYTES ? {} : mp4Info(new Uint8Array(await file.slice(at, at + size).arrayBuffer()))
    at += size
  }
  return {}
}
