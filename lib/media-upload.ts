/**
 * Uploading a post's image or video, shared by Compose and the bulk scheduler.
 *
 * Both used to POST the file through /api/media/upload. A Vercel function
 * accepts at most 4.5 MB of request body, so any video over that, and many
 * phone photos, was refused before the route ran, and Compose said "check
 * your connection". Now the browser asks /api/media/upload-url for a signed
 * URL (same checks as before) and puts the file straight into storage, the
 * way Video Studio already did.
 */

export const MEDIA_ALLOWED_TYPES = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
  'video/mp4', 'video/quicktime', 'video/webm', 'video/mov',
]

/** SocialMate's per-file cap, and what the publishers will fetch (lib/publish/video.ts). */
export const MEDIA_MAX_BYTES = 50 * 1024 * 1024

/** Under Bluesky's 2 MB, the smallest picture limit of the platforms (lib/publish/*). */
const PICTURE_BYTES = 1_900_000

/**
 * A photo too big for every platform, redrawn to fit. A phone photo is 2 to 8 MB,
 * and Bluesky refuses anything over 2. GIFs are left alone, since a redrawn one
 * stops moving, and so is a file this browser can't draw: it goes up as it is.
 */
async function fitForEveryPlatform(file: File): Promise<File> {
  if (file.size <= PICTURE_BYTES || !/^image\/(jpe?g|png|webp)$/.test(file.type)) return file
  try {
    const picture = await createImageBitmap(file)
    for (const [longest, quality] of [[2560, 0.9], [2048, 0.85], [1600, 0.8]]) {
      const scale  = Math.min(1, longest / Math.max(picture.width, picture.height))
      const canvas = Object.assign(document.createElement('canvas'), {
        width: Math.round(picture.width * scale), height: Math.round(picture.height * scale),
      })
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(picture, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', quality))
      if (blob && blob.size <= PICTURE_BYTES) return new File([blob], `${file.name.replace(/\.\w+$/, '')}.jpg`, { type: 'image/jpeg' })
    }
  } catch (err) {
    console.warn('[upload] picture not resized:', err instanceof Error ? err.message : err)
  }
  return file
}

export type MediaUploadResult =
  | { ok: true; url: string; path: string; bytes: number; type: 'image' | 'video' }
  | { ok: false; error: string }

/** Browser only: puts one file in storage and returns its public URL. */
export async function uploadMediaFile(original: File): Promise<MediaUploadResult> {
  const file = await fitForEveryPlatform(original)
  let res: Response
  try {
    res = await fetch('/api/media/upload-url', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ name: file.name, type: file.type, size: file.size }),
    })
  } catch {
    return { ok: false, error: 'Upload failed. Check your connection and try again.' }
  }
  const data = await res.json().catch(() => ({} as Record<string, unknown>))
  if (!res.ok || typeof data.signedUrl !== 'string' || typeof data.publicUrl !== 'string' || typeof data.path !== 'string') {
    return { ok: false, error: typeof data.error === 'string' ? data.error : `Upload failed (${res.status}). Try again.` }
  }
  try {
    const put = await fetch(data.signedUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } })
    if (!put.ok) return { ok: false, error: `Upload failed (${put.status}). Try again.` }
  } catch {
    return { ok: false, error: 'Upload failed. Check your connection and try again.' }
  }
  return { ok: true, url: data.publicUrl, path: data.path, bytes: file.size, type: data.type === 'video' ? 'video' : 'image' }
}
