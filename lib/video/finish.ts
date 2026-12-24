// One way to get the finished file, for every screen that makes one: frame by
// frame where the browser can (lib/video/render.ts), and the page's own
// recorder where it can't. Reports how it went, so a browser that fails at one
// of them shows up in the numbers instead of in someone's post.
import { track } from '@/lib/analytics'
import { RenderStopped, canRender, renderVideo, type RenderJob } from './render'

export async function finishVideo(
  job: RenderJob, where: 'studio' | 'clip_maker' | 'ai_editor' | 'words', record?: () => Promise<Blob>,
): Promise<Blob> {
  const began = performance.now()
  const seconds = Math.round(job.segments.reduce((n, s) => n + s.end - s.start, 0))
  const done = (blob: Blob, how: 'frames' | 'recorder') => {
    track('video_exported', { where, how, seconds, took_s: Math.round((performance.now() - began) / 1000), mb: Math.round(blob.size / 1e6) })
    return blob
  }
  let reason: unknown = null
  if (await canRender(job.width, job.height)) {
    try {
      const blob = await renderVideo(job)
      if (blob.size < 1024) throw new Error('The finished video came out empty.')
      return done(blob, 'frames')
    } catch (e) {
      if (e instanceof RenderStopped) throw e
      reason = e
      console.warn('[video] frame by frame export failed', e)
      track('video_export_failed', { where, how: 'frames', detail: (e instanceof Error ? e.message : String(e)).slice(0, 140) })
    }
  }
  if (record) {
    try { return done(await record(), 'recorder') }
    catch (e) {
      track('video_export_failed', { where, how: 'recorder', detail: (e instanceof Error ? e.message : String(e)).slice(0, 140) })
      throw reason ?? e
    }
  }
  throw reason ?? new Error('This browser can’t make a finished video. Try Chrome, Edge or an up-to-date Safari.')
}

/** Hands a file to the person's own device. */
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
