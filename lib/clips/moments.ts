// Finds the moments worth clipping in a long recording, from its sound alone:
// where it gets loud against what is normal around it, where quiet turns loud,
// where it stays loud, where someone talks faster. No AI and no server, so it
// is free for everyone and works on a recording nobody has uploaded.
//
// Everything here is plain arithmetic over numbers, tested without a browser in
// scripts/test-clip-moments.mjs. lib/clips/read-sound.ts feeds it.

/** One measurement for every quarter second. */
export const HOP_S = 0.25
const FRAME_S = 0.025
const FRAMES_PER_HOP = 10
const FLOOR_DB = -60

export interface Sound {
  /** Loudness of each quarter second, in dB below full scale. */
  level: Float32Array
  /** How many syllable-like bursts each quarter second holds. */
  bursts: Float32Array
  seconds: number
}

const dB = (rms: number) => Math.max(FLOOR_DB, 20 * Math.log10(rms + 1e-7))

/** Reads sound a piece at a time, so a three-hour stream never sits in memory. */
export class SoundReader {
  private level: number[] = []
  private bursts: number[] = []
  private frameSum = 0
  private frameN = 0
  private hopSum = 0
  private hopN = 0
  private hopFrames = 0
  private hopBursts = 0
  private slow = FLOOR_DB
  private rising = false
  private read = 0
  private rate = 0
  private frames = 0

  push(samples: Float32Array, sampleRate: number) {
    this.rate = sampleRate
    // Where each frame ends is worked out from the start, not added up: at
    // 44.1 kHz a rounded frame would drift by seconds over a long stream.
    let next = Math.round((this.frames + 1) * sampleRate * FRAME_S)
    for (let i = 0; i < samples.length; i++) {
      this.frameSum += samples[i] * samples[i]
      this.frameN++
      if (++this.read < next) continue
      next = Math.round((++this.frames + 1) * sampleRate * FRAME_S)
      const now = dB(Math.sqrt(this.frameSum / this.frameN))
      // A burst: this 25 ms is well above the last fifth of a second.
      const up = now > this.slow + 5 && now > -48
      if (up && !this.rising) this.hopBursts++
      this.rising = up
      this.slow += (now - this.slow) * 0.18
      this.hopSum += this.frameSum
      this.hopN += this.frameN
      this.frameSum = 0; this.frameN = 0
      if (++this.hopFrames >= FRAMES_PER_HOP) this.closeHop()
    }
  }

  private closeHop() {
    this.level.push(dB(Math.sqrt(this.hopSum / Math.max(1, this.hopN))))
    this.bursts.push(this.hopBursts)
    this.hopSum = 0; this.hopN = 0; this.hopFrames = 0; this.hopBursts = 0
  }

  finish(): Sound {
    if (this.hopFrames > 2) this.closeHop()
    return { level: Float32Array.from(this.level), bursts: Float32Array.from(this.bursts), seconds: this.rate ? this.read / this.rate : 0 }
  }
}

export type Reason = 'spike' | 'quiet_then_loud' | 'stays_loud' | 'fast_talk'

export const REASON_TEXT: Record<Reason, string> = {
  spike: 'Sudden loud moment',
  quiet_then_loud: 'Quiet, then loud',
  stays_loud: 'Energy stays up',
  fast_talk: 'Fast talking',
}

export interface Moment {
  id: string
  start: number
  end: number
  /** The loudest point, in seconds. */
  peak: number
  /** 1 to 99, against the rest of this recording. */
  score: number
  reasons: Reason[]
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

function median(values: number[]): number {
  if (!values.length) return FLOOR_DB
  const s = values.sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/**
 * What is normal around each point: the middle loudness of the three minutes
 * about it, and how far it usually strays. Worked out every five seconds and
 * drawn straight between, which is plenty and stays quick on a long stream.
 */
function normal(level: Float32Array): { base: Float32Array; spread: Float32Array } {
  const n = level.length, step = 20, half = 360
  const at: number[] = [], b: number[] = [], s: number[] = []
  for (let i = 0; i < n + step; i += step) {
    const c = Math.min(i, n - 1), near: number[] = []
    for (let j = Math.max(0, c - half); j < Math.min(n, c + half); j += 4) if (level[j] > -52) near.push(level[j])
    const mid = near.length >= 8 ? median(near.slice()) : -52
    at.push(c); b.push(mid)
    // Never less than 2 dB: in steady music a wobble is not a moment.
    s.push(Math.max(2, near.length >= 8 ? median(near.map(x => Math.abs(x - mid))) * 1.5 : 4))
  }
  const base = new Float32Array(n), spread = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const k = Math.min(at.length - 2, Math.floor(i / step)), f = at[k + 1] > at[k] ? (i - at[k]) / (at[k + 1] - at[k]) : 0
    base[i] = b[k] + (b[k + 1] - b[k]) * f
    spread[i] = s[k] + (s[k + 1] - s[k]) * f
  }
  return { base, spread }
}

/** Running sums, so the average of any stretch is two lookups. */
function averager(v: Float32Array) {
  const sum = new Float64Array(v.length + 1)
  for (let i = 0; i < v.length; i++) sum[i + 1] = sum[i] + v[i]
  return (from: number, to: number) => {
    const a = clamp(from, 0, v.length), b = clamp(to, 0, v.length)
    return b > a ? (sum[b] - sum[a]) / (b - a) : v[clamp(from, 0, v.length - 1)] ?? 0
  }
}

interface Signals { base: Float32Array; raw: Float32Array; above: Float32Array; jump: Float32Array; hold: Float32Array; talk: Float32Array }

function signals(sound: Sound): Signals {
  const { level, bursts } = sound, n = level.length
  const { base, spread } = normal(level)
  const lvl = averager(level), brs = averager(bursts)
  const usual = brs(0, n)
  const s: Signals = { base, raw: new Float32Array(n), above: new Float32Array(n), jump: new Float32Array(n), hold: new Float32Array(n), talk: new Float32Array(n) }
  const loud = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    s.above[i] = clamp((lvl(i - 1, i + 2) - base[i]) / spread[i], 0, 6)
    loud[i] = level[i] > base[i] + spread[i] ? 1 : 0
  }
  const loudShare = averager(loud)
  for (let i = 0; i < n; i++) {
    s.jump[i] = i < 6 ? 0 : clamp((lvl(i, i + 6) - lvl(i - 14, i - 2)) / spread[i], 0, 6)
    s.hold[i] = loudShare(i, i + 16)
    s.talk[i] = usual > 0.05 ? clamp((brs(i - 6, i + 6) - usual) / (usual * 0.5 + 0.2), 0, 3) : 0
    s.raw[i] = 0.45 * s.above[i] / 6 + 0.25 * s.jump[i] / 6 + 0.2 * s.hold[i] * Math.min(1, s.above[i] / 2) + 0.1 * s.talk[i] / 3
  }
  return s
}

export const CLIP_LENGTHS = [15, 30, 45, 60] as const
export const MIN_CLIP_S = 3
export const MAX_CLIP_S = 180

/** The quietest spot in a stretch, so a clip doesn't start or end inside a word. */
function quietest(level: Float32Array, from: number, to: number, near: number): number {
  let best = clamp(near, 0, level.length), cost = Infinity
  for (let i = Math.max(0, from); i <= Math.min(level.length - 1, to); i++) {
    const c = level[i] + Math.abs(i - near) * 0.35
    if (c < cost) { cost = c; best = i }
  }
  return best
}

/** Two seconds: what a clip keeps before its peak however silent it is. */
const LEAD_HOPS = 8

/**
 * Silence at either end makes people swipe away, so a clip opens a quarter
 * second before its first sound and closes half a second after its last. What
 * it drops from the front it gains at the back, if there is sound there.
 */
function withoutDeadAir(level: Float32Array, base: Float32Array, a: number, b: number, p: number): [number, number] {
  const dead = (i: number) => level[i] < -50 || level[i] < base[i] - 18
  let from = a
  while (from < p - LEAD_HOPS && dead(from)) from++
  if (from > a) from = Math.max(a, from - 1)
  let to = Math.min(level.length, b + (from - a))
  while (to > p + LEAD_HOPS && dead(to - 1)) to--
  return [from, Math.min(level.length, Math.max(to, Math.min(b, to + 2)))]
}

/**
 * The best moments, strongest first, none on top of another. Fewer than asked
 * when the recording doesn't have them: a flat recording returns none, and the
 * screen says so.
 */
export function findMoments(sound: Sound, { length = 30, count = 12 }: { length?: number; count?: number } = {}): Moment[] {
  const { level, seconds } = sound, n = level.length
  if (n < MIN_CLIP_S / HOP_S) return []
  const s = signals(sound)
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => s.raw[b] - s.raw[a] || a - b)
  const top = s.raw[order[0]]
  const need = Math.max(0.24, top * 0.35)
  const apart = Math.round(length * 0.9 / HOP_S)
  const peaks: number[] = []
  for (const i of order) {
    if (peaks.length >= count || s.raw[i] < need) break
    if (peaks.every(p => Math.abs(p - i) >= apart)) peaks.push(i)
  }

  const out: Moment[] = []
  for (const p of peaks) {
    // Most of the clip comes before the peak: the scream needs its reason.
    let a = p - Math.round(length * 0.6 / HOP_S), b = p + Math.round(length * 0.4 / HOP_S)
    const longest = Math.round(length * 1.35 / HOP_S)
    while (b < n && b - a < longest && s.above[Math.min(n - 1, b)] > 1.5) b++
    if (a < 0) { b = Math.min(n, b - a); a = 0 }
    if (b > n) { a = Math.max(0, a - (b - n)); b = n }
    a = a === 0 ? 0 : quietest(level, a - 6, a + 8, a)
    b = b >= n ? n : quietest(level, b - 4, b + 10, b)
    ;[a, b] = withoutDeadAir(level, s.base, a, b, p)
    const start = a * HOP_S, end = Math.min(seconds, b * HOP_S)
    if (end - start < MIN_CLIP_S) continue
    const reasons: Reason[] = []
    if (s.jump[p] >= 2.5) reasons.push('quiet_then_loud')
    if (s.above[p] >= 2 && !reasons.length) reasons.push('spike')
    if (s.hold[p] >= 0.6) reasons.push('stays_loud')
    if (s.talk[p] >= 1) reasons.push('fast_talk')
    if (!reasons.length) reasons.push('spike')
    out.push({ id: `m${p}`, start, end, peak: p * HOP_S, score: clamp(Math.round(s.raw[p] * 100), 1, 99), reasons })
  }
  return out
}

/** A moment the person marked themselves, ending just after the playhead. */
export function ownMoment(at: number, length: number, seconds: number): Moment {
  const start = clamp(at - length * 0.5, 0, Math.max(0, seconds - MIN_CLIP_S))
  return { id: `own-${Math.round(at * 1000)}`, start, end: Math.min(seconds, start + length), peak: clamp(at, 0, seconds), score: 0, reasons: [] }
}

/** Up to this long, a video is a clip already: cutting it down is not what someone opened it for. */
export const WHOLE_CLIP_S = 60
export const WHOLE_ID = 'own-whole'

/** What to open on when nothing was found: all of a short video, or a stretch near the start of a long one. */
export function firstMoment(length: number, seconds: number): Moment {
  if (seconds <= WHOLE_CLIP_S) return { id: WHOLE_ID, start: 0, end: seconds, peak: seconds / 2, score: 0, reasons: [] }
  return ownMoment(15, length, seconds)
}

/** Moves one end of a clip, inside the recording and never shorter or longer than a clip can be. */
export function trimClip(clip: { start: number; end: number }, edge: 'start' | 'end', to: number, seconds: number): { start: number; end: number } {
  return edge === 'start'
    ? { start: clamp(to, Math.max(0, clip.end - MAX_CLIP_S), clip.end - MIN_CLIP_S), end: clip.end }
    : { start: clip.start, end: clamp(to, clip.start + MIN_CLIP_S, Math.min(seconds, clip.start + MAX_CLIP_S)) }
}

/** Loudness as bar heights, 0 to 1, for a stretch of the recording. */
export function bars(sound: Sound, from: number, to: number, count: number): number[] {
  const out: number[] = []
  const lvl = averager(sound.level)
  for (let i = 0; i < count; i++) {
    const a = (from + (to - from) * i / count) / HOP_S, b = (from + (to - from) * (i + 1) / count) / HOP_S
    out.push(clamp((lvl(Math.floor(a), Math.max(Math.floor(a) + 1, Math.ceil(b))) + 50) / 46, 0.04, 1))
  }
  return out
}
