// Music for words videos: 20 tracks we made ourselves from nothing but math (no
// samples, loops or songs), so there is nothing to license, and people can also
// use a file of their own. Each track is a loop; `seconds` is where it repeats.
export interface MusicTrack { id: string; name: string; mood: Mood; seconds: number }
export type Mood = 'calm' | 'lofi' | 'upbeat' | 'hype' | 'epic'

export const MOODS: { id: Mood; name: string }[] = [
  { id: 'lofi', name: 'Lo-fi' }, { id: 'calm', name: 'Calm' }, { id: 'upbeat', name: 'Upbeat' }, { id: 'hype', name: 'Hype' }, { id: 'epic', name: 'Big' },
]

const BARS = 16
const make = (mood: Mood, list: [id: string, bpm: number][]): MusicTrack[] => list.map(([id, bpm]) => ({
  id, mood, seconds: (BARS * 4 * 60) / bpm, name: id.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()),
}))

/** The files are public/music/<id>.mp3. */
export const TRACKS: MusicTrack[] = [
  ...make('lofi', [['porch-light', 78], ['late-shift', 84], ['rain-check', 72], ['slow-coffee', 88]]),
  ...make('calm', [['still-water', 62], ['first-snow', 66], ['starlight', 58], ['deep-breath', 64]]),
  ...make('upbeat', [['open-road', 112], ['first-win', 118], ['good-morning', 108], ['door-is-open', 122]]),
  ...make('hype', [['night-drive', 140], ['level-up', 146], ['no-sleep', 136], ['big-entrance', 150]]),
  ...make('epic', [['long-climb', 92], ['before-the-rain', 84], ['new-chapter', 96], ['walls-of-uruk', 88]]),
]

const FADE_IN_S = 0.15
const FADE_OUT_S = 1.6

/**
 * Exactly `total` seconds of it. Each round starts `loop` seconds after the one
 * before and is added on top, so the little silence MP3 puts at the ends of a
 * file is never heard as a gap.
 */
export function musicFor(input: Float32Array[], rate: number, loop: number, total: number): Float32Array[] {
  const n = Math.max(1, Math.round(total * rate)), step = Math.max(1, Math.round(loop * rate))
  const fadeIn = FADE_IN_S * rate, fadeOut = Math.min(FADE_OUT_S * rate, n / 2)
  return input.slice(0, 2).map(src => {
    const out = new Float32Array(n)
    for (let at = 0; at < n; at += step) for (let i = 0, end = Math.min(src.length, n - at); i < end; i++) out[at + i] += src[i]
    for (let i = 0; i < n; i++) out[i] *= Math.min(1, i / fadeIn, (n - 1 - i) / fadeOut)
    return out
  })
}
