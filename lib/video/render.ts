// Makes the finished video, in the person's own browser. Every frame is read,
// drawn and written in order, so it doesn't matter whether the tab is in front,
// and it usually takes less time than the video lasts. The old way recorded the
// screen while the video played: as long as the video, and broken by switching
// tabs. Nothing is uploaded here and nothing costs us anything.
//
// mediabunny (MPL-2.0) reads and writes the files. It is loaded only when
// someone makes a video, never with the page.
import type { Source } from './scene'
import { canReadSound, soundBetween } from './sound'
import { addSamples, placeVoices, soften, talking, totalSeconds, type Segment, type VoiceTrack } from './mix'

type Mb = typeof import('mediabunny')
type Ctx2d = CanvasRenderingContext2D

let loaded: Promise<Mb> | null = null
export function loadMediabunny(): Promise<Mb> {
  loaded ??= import('mediabunny').catch(e => { loaded = null; throw e })
  return loaded
}

export interface RenderJob {
  /** Left out when there is no source video: every frame is drawn from nothing (lib/words). `src` is then empty. */
  file?: Blob
  /** The parts to keep, in order, in seconds of the source. */
  segments: Segment[]
  width: number
  height: number
  /** Draws one finished frame. `t` is the source time, `out` the finished time. */
  draw: (ctx: Ctx2d, src: Source, t: number, out: number) => void
  /** The video's own sound, 0 to 1. */
  volume: number
  voices?: VoiceTrack[]
  /** How loud the video stays while a voice talks, 0 to 1. */
  duck?: number
  /** The file has to stay under 50 MB, even if that costs some sharpness. */
  mustFit?: boolean
  onProgress?: (share: number) => void
  signal?: AbortSignal
}

export class RenderStopped extends Error { constructor() { super('Stopped.') } }

/**
 * Bits per second for a video of this length: sharp, and under the 50 MB the
 * media library and YouTube path take whenever that leaves a good picture, or
 * always when it has to fit (three minutes comes to about 2 Mb/s).
 */
export function bitrateFor(seconds: number, width: number, height: number, mustFit = false): number {
  const sharp = Math.min(width, height) >= 1000
  const best = sharp ? 10_000_000 : 6_000_000
  const least = mustFit ? 1_200_000 : sharp ? 4_500_000 : 2_500_000
  const fits = (46 * 1024 * 1024 * 8) / Math.max(1, seconds) - 128_000
  return Math.round(Math.min(best, Math.max(least, fits)))
}

/** 1080 wide when the source has the detail for it, 720 when it doesn't. */
export function outputSize(sw: number, sh: number): { width: number; height: number } {
  return Math.min(sw, sh) >= 1000 ? { width: 1080, height: 1920 } : { width: 720, height: 1280 }
}

/** Whether this browser can make the file this way. */
export async function canRender(width = 1080, height = 1920): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoDecoder === 'undefined') return false
  try {
    const { canEncodeVideo } = await loadMediabunny()
    return await canEncodeVideo('avc', { width, height })
  } catch (e) {
    console.warn('[video] could not check the encoder', e)
    return false
  }
}

/** The whole file's sound, for a kind neither way in lib/video/sound.ts reads. */
async function decodeWhole(file: Blob | undefined): Promise<AudioBuffer | null> {
  if (!file || file.size > 300 * 1024 * 1024) return null
  const ctx = new AudioContext()
  try { return await ctx.decodeAudioData(await file.arrayBuffer()) }
  catch { return null }
  finally { void ctx.close() }
}

const channelsOf = (b: AudioBuffer) => Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => b.getChannelData(c))

/** Sound goes in pieces this long, so a ten-minute video never sits in memory whole. */
const PIECE_S = 10

export async function renderVideo(job: RenderJob): Promise<Blob> {
  const mb = await loadMediabunny()
  const stopped = () => { if (job.signal?.aborted) throw new RenderStopped() }
  const total = totalSeconds(job.segments)
  if (!(total > 0)) throw new Error('There is nothing to export.')

  const input = job.file ? new mb.Input({ source: new mb.BlobSource(job.file), formats: mb.ALL_FORMATS }) : null
  let output: InstanceType<Mb['Output']> | null = null
  try {
    const video = input ? await input.getPrimaryVideoTrack() : null
    if (input && !video) throw new Error('That file has no video in it.')
    if (video && !(await video.canDecode())) throw new Error('This browser can’t read that video’s format. Try Chrome or Edge, or save it as an MP4.')

    const sw = video ? await video.getDisplayWidth() : job.width, sh = video ? await video.getDisplayHeight() : job.height
    // A 4K source is read at 1080p size: the finished frame is no bigger.
    const shrink = Math.min(1, 2160 / Math.max(sw, sh))
    const srcW = Math.round(sw * shrink), srcH = Math.round(sh * shrink)
    const metrics = video ? await video.computeFrameRateMetrics().catch(() => null) : null
    const native = metrics?.bestGuessFrameRate ?? 30
    const fps = native > 45 ? 60 : native > 27 ? 30 : Math.max(12, Math.round(native))

    const canvas = document.createElement('canvas')
    canvas.width = job.width; canvas.height = job.height
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('This browser could not open a canvas to draw the video on.')

    const target = new mb.BufferTarget()
    output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target })
    const picture = new mb.CanvasSource(canvas, { codec: 'avc', bitrate: bitrateFor(total, job.width, job.height, job.mustFit), keyFrameInterval: 2 })
    output.addVideoTrack(picture, { frameRate: fps })

    // ── Sound ──
    const voices = job.voices ?? []
    const track = input && job.volume > 0 ? await input.getPrimaryAudioTrack() : null
    const byPiece = track ? await canReadSound(track) : false
    const whole = track && !byPiece ? await decodeWhole(job.file) : null
    if (track && !byPiece && !whole) throw new Error('This browser can’t read that video’s sound. Try Chrome or Edge.')
    const withSound = !!track || voices.length > 0
    const own = whole ? whole.sampleRate : track ? await track.getSampleRate() : 48_000
    const rate = own === 44_100 ? 44_100 : 48_000
    let sound: InstanceType<Mb['AudioBufferSource']> | null = null
    if (withSound) {
      if (!(await mb.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: rate }))) {
        const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
        registerAacEncoder()
      }
      sound = new mb.AudioBufferSource({ codec: 'aac', bitrate: 160_000 })
      output.addAudioTrack(sound)
    }
    await output.start()

    let videoDone = 0, soundDone = withSound ? 0 : 1
    const tell = () => job.onProgress?.(Math.min(1, videoDone * 0.92 + soundDone * 0.08))

    const pictures = async () => {
      const frames = Math.max(1, Math.round(total * fps))
      if (!video) {
        const nothing: Source = { image: canvas, w: 0, h: 0 }
        for (let i = 0; i < frames; i++) {
          stopped()
          job.draw(ctx, nothing, i / fps, i / fps)
          await picture.add(i / fps, 1 / fps)
          videoDone = (i + 1) / frames
          // Lets the page draw its progress and hear Stop.
          if (i % 10 === 9) { tell(); await new Promise(r => setTimeout(r, 0)) }
        }
        picture.close()
        return
      }
      const sink = new mb.CanvasSink(video, { width: srcW, height: srcH, fit: 'fill', poolSize: 2 })
      const times: number[] = []
      let before = 0, seg = 0
      for (let i = 0; i < frames; i++) {
        const out = i / fps
        while (seg < job.segments.length - 1 && out >= before + (job.segments[seg].end - job.segments[seg].start)) {
          before += job.segments[seg].end - job.segments[seg].start
          seg++
        }
        times.push(job.segments[seg].start + (out - before))
      }
      let i = 0
      for await (const frame of sink.canvasesAtTimestamps(times)) {
        stopped()
        // A gap in the source (a dropped frame, a late first frame) keeps the
        // last picture instead of leaving a hole.
        if (frame) job.draw(ctx, { image: frame.canvas, w: srcW, h: srcH }, times[i], i / fps)
        await picture.add(i / fps, 1 / fps)
        i++
        videoDone = i / frames
        if (i % 5 === 0) tell()
      }
      picture.close()
    }

    const sounds = async () => {
      if (!sound) return
      const samples = Math.round(total * rate)
      const piece = PIECE_S * rate
      const placed = placeVoices(job.segments, voices)
      const spans: Segment[] = placed.map(p => ({ start: p.at, end: p.at + (p.channels[0].length / p.sampleRate) }))
      const duck = job.duck ?? 1
      for (let from = 0; from < samples; from += piece) {
        stopped()
        const n = Math.min(piece, samples - from)
        const mixed = [new Float32Array(n), new Float32Array(n)]
        const gain = (i: number) => job.volume * (1 - (1 - duck) * (spans.length ? talking(spans, (from + i) / rate) : 0))
        let before = 0
        for (const s of job.segments) {
          const len = s.end - s.start
          // This piece's share of the segment, in seconds of the source.
          const a = s.start + Math.max(0, from / rate - before)
          const b = s.start + Math.min(len, (from + n) / rate - before)
          if (b > a) {
            const place = (time: number) => Math.round((before + (time - s.start)) * rate) - from
            const add = (chans: Float32Array[], time: number, inRate: number) => {
              // Never past this segment's own edges, or the next part's sound doubles.
              const lo = Math.max(0, Math.round(before * rate) - from), hi = Math.min(n, Math.round((before + len) * rate) - from)
              addSamples(mixed.map(m => m.subarray(lo, hi)), place(time) - lo, rate, chans, inRate, i => gain(i + lo))
            }
            if (whole) {
              const i0 = Math.floor(a * whole.sampleRate), i1 = Math.ceil(b * whole.sampleRate)
              add(channelsOf(whole).map(c => c.subarray(i0, i1)), i0 / whole.sampleRate, whole.sampleRate)
            } else if (track) {
              for await (const got of soundBetween(mb, track, a, b)) add(channelsOf(got.buffer), got.timestamp, got.buffer.sampleRate)
            }
          }
          before += len
        }
        for (const p of placed) addSamples(mixed, Math.round(p.at * rate) - from, rate, p.channels, p.sampleRate, () => p.gain)
        const buffer = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate })
        for (let c = 0; c < 2; c++) {
          const data = mixed[c]
          for (let i = 0; i < n; i++) data[i] = soften(data[i])
          buffer.copyToChannel(data, c)
        }
        await sound.add(buffer)
        soundDone = Math.min(1, (from + n) / samples)
        tell()
      }
      sound.close()
    }

    await Promise.all([pictures(), sounds()])
    stopped()
    await output.finalize()
    if (!target.buffer) throw new Error('The finished video came out empty. Try again.')
    job.onProgress?.(1)
    return new Blob([target.buffer], { type: 'video/mp4' })
  } catch (e) {
    if (output && output.state !== 'finalized' && output.state !== 'canceled') await output.cancel().catch(() => {})
    throw e
  } finally {
    input?.dispose()
  }
}
