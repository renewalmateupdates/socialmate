// The finished video's sound: the video's own, turned down while someone
// talks over it, plus each voice recording at its place. Plain arithmetic on
// samples, so it is the same in every browser and tested without one
// (scripts/test-video-mix.mjs).

export interface Segment { start: number; end: number }

/** A recording laid over the video. `at` is seconds into the source video. */
export interface VoiceTrack {
  at: number
  /** 0 to 2. 1 is as recorded. */
  gain: number
  sampleRate: number
  channels: Float32Array[]
}

export const voiceSeconds = (v: Pick<VoiceTrack, 'channels' | 'sampleRate'>) => (v.channels[0]?.length ?? 0) / v.sampleRate

/** Seconds into the finished video for a moment of the source, or null when that moment is cut. */
export function outTimeOf(segments: Segment[], t: number): number | null {
  let before = 0
  for (const s of segments) {
    if (t >= s.start && t < s.end) return before + (t - s.start)
    before += s.end - s.start
  }
  return null
}

/**
 * Each recording's place in the finished video. One that began in a part that
 * was trimmed off starts partway through, the way it sounded over the source,
 * and one that falls entirely in a cut is left out.
 */
export function placeVoices(segments: Segment[], voices: VoiceTrack[]): VoiceTrack[] {
  const out: VoiceTrack[] = []
  for (const v of voices) {
    const end = v.at + voiceSeconds(v)
    let before = 0
    for (const s of segments) {
      if (v.at < s.end && end > s.start) {
        const skip = Math.max(0, s.start - v.at)
        const at = before + Math.max(0, v.at - s.start)
        const from = Math.round(skip * v.sampleRate)
        if (from < (v.channels[0]?.length ?? 0)) out.push({ ...v, at, channels: v.channels.map(c => c.subarray(from)) })
        break
      }
      before += s.end - s.start
    }
  }
  return out
}

export const totalSeconds = (segments: Segment[]) => segments.reduce((n, s) => n + Math.max(0, s.end - s.start), 0)

/** How long the video's sound takes to dip and come back. */
export const DUCK_FADE_S = 0.18

/** 0 while nobody talks, 1 while someone does, sliding between the two. */
export function talking(spans: Segment[], t: number): number {
  let most = 0
  for (const s of spans) {
    const inside = Math.min(t - (s.start - DUCK_FADE_S), (s.end + DUCK_FADE_S) - t) / DUCK_FADE_S
    most = Math.max(most, Math.min(1, inside))
  }
  return Math.max(0, most)
}

/** Loud sums bend instead of crackling. Anything under 0.9 is untouched. */
export function soften(x: number): number {
  const a = Math.abs(x)
  if (a <= 0.9) return x
  return Math.sign(x) * (0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1))
}

/**
 * Adds `input` to `out`, starting at sample `outAt` of the output (which may be
 * negative or past the end), reading it at its own sample rate.
 */
export function addSamples(
  out: Float32Array[], outAt: number, outRate: number,
  input: Float32Array[], inputRate: number, gainAt: (sample: number) => number,
) {
  const frames = input[0]?.length ?? 0
  if (!frames) return
  const step = inputRate / outRate
  const length = Math.floor(frames / step)
  const from = Math.max(0, -outAt)
  const to = Math.min(length, out[0].length - outAt)
  for (let c = 0; c < out.length; c++) {
    const src = input[Math.min(c, input.length - 1)]
    const dst = out[c]
    for (let i = from; i < to; i++) {
      let v: number
      if (step === 1) v = src[i]
      else {
        const p = i * step, k = Math.floor(p), f = p - k
        v = src[k] * (1 - f) + (src[k + 1] ?? src[k]) * f
      }
      dst[outAt + i] += v * gainAt(outAt + i)
    }
  }
}
