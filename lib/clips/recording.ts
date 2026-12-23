// Opens a long recording from the person's own disk and reads what the clip
// maker needs: how long it is, its sound for lib/clips/moments.ts, a picture
// for each moment. The file is read where it is, piece by piece, and never
// uploaded, so its size doesn't matter much and it costs us nothing.
import { loadMediabunny } from '@/lib/video/render'
import { canReadSound, soundBetween } from '@/lib/video/sound'
import { HOP_S, SoundReader, type Sound } from './moments'

export const RECORDING_TYPES = '.mp4,.m4v,.mov,.mkv,.webm,.ts,.m2ts,video/mp4,video/quicktime,video/webm,video/x-matroska,video/mp2t'

export interface Recording {
  file: File
  seconds: number
  width: number
  height: number
  hasSound: boolean
}

async function input(file: Blob) {
  const mb = await loadMediabunny()
  return { mb, input: new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS }) }
}

export async function openRecording(file: File): Promise<Recording> {
  const { input: inp } = await input(file)
  try {
    if (!(await inp.canRead())) throw new Error('That file isn’t a video this page can read. Use MP4, MOV, MKV, WebM or TS.')
    const video = await inp.getPrimaryVideoTrack()
    if (!video) throw new Error('That file has no video in it.')
    if (typeof VideoDecoder === 'undefined' || !(await video.canDecode())) {
      throw new Error('This browser can’t read that video’s format. Try Chrome or Edge on a computer, or save it as an MP4 (H.264).')
    }
    const sound = await inp.getPrimaryAudioTrack()
    return {
      file, seconds: (await inp.getDurationFromMetadata().catch(() => null)) ?? await inp.computeDuration(),
      width: await video.getDisplayWidth(), height: await video.getDisplayHeight(),
      hasSound: !!sound && await canReadSound(sound),
    }
  } finally { inp.dispose() }
}

/** The recording's loudness, start to end. Stopping early keeps what was read. */
export async function readRecording(rec: Recording, onProgress: (share: number) => void, signal: AbortSignal): Promise<Sound> {
  const { mb, input: inp } = await input(rec.file)
  const reader = new SoundReader()
  try {
    const track = await inp.getPrimaryAudioTrack()
    if (!track) return reader.finish()
    let rate = 0, read = 0, told = 0, rested = performance.now()
    for await (const { buffer, timestamp } of soundBetween(mb, track)) {
      if (signal.aborted) break
      rate ||= buffer.sampleRate
      // A hole in the sound (a dropped connection) is silence, or every moment after it is early.
      const gap = Math.round(timestamp * rate) - read
      if (gap > rate * HOP_S) {
        const blank = new Float32Array(rate)
        for (let left = gap; left > 0; left -= rate) reader.push(left >= rate ? blank : blank.subarray(0, left), rate)
        read += gap
      }
      const one = buffer.getChannelData(0)
      reader.push(one, rate)
      read += one.length
      const share = Math.min(1, timestamp / Math.max(1, rec.seconds))
      if (share - told > 0.005) { told = share; onProgress(share) }
      // Lets the page draw and answer a press on Stop.
      if (performance.now() - rested > 40) { await new Promise(r => setTimeout(r, 0)); rested = performance.now() }
    }
    return reader.finish()
  } finally { inp.dispose() }
}

/** A small picture at each time, handed over as soon as it is ready. */
export async function pictures(file: Blob, times: number[], onPicture: (i: number, url: string) => void, signal: AbortSignal): Promise<void> {
  if (!times.length) return
  const { mb, input: inp } = await input(file)
  try {
    const video = await inp.getPrimaryVideoTrack()
    if (!video) return
    const w = await video.getDisplayWidth(), h = await video.getDisplayHeight()
    const sink = new mb.CanvasSink(video, { width: 192, height: Math.max(2, Math.round(192 * h / w)), fit: 'fill' })
    const order = times.map((t, i) => ({ t, i })).sort((a, b) => a.t - b.t)
    let k = 0
    for await (const got of sink.canvasesAtTimestamps(order.map(o => o.t))) {
      if (signal.aborted) return
      const { i } = order[k++]
      if (!got) continue
      const small = document.createElement('canvas')
      small.width = got.canvas.width; small.height = got.canvas.height
      small.getContext('2d')?.drawImage(got.canvas, 0, 0)
      onPicture(i, small.toDataURL('image/jpeg', 0.7))
    }
  } finally { inp.dispose() }
}

/**
 * A short copy the browser's own player can play, for a kind it can't (MKV in
 * Safari, TS anywhere). Nothing is made again, only rewrapped, so it is quick.
 */
export async function playableCopy(file: Blob, from: number, to: number): Promise<{ blob: Blob; offset: number }> {
  const { mb, input: inp } = await input(file)
  try {
    const target = new mb.BufferTarget()
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target })
    const start = Math.max(0, from)
    const work = await mb.Conversion.init({ input: inp, output, tracks: 'primary', trim: { start, end: to } })
    await work.execute()
    return { blob: new Blob([target.buffer!], { type: 'video/mp4' }), offset: start }
  } finally { inp.dispose() }
}
