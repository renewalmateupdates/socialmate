// Turns what someone wrote into a timed video script: short screens of words, each
// up long enough to read. Pure, and tested with random text in
// scripts/test-words-video.mjs, because splitting text is where words go missing.

/** Room for about two minutes of reading. */
export const MAX_CHARS = 2000
/** YouTube counts a vertical video up to this long as a Short. */
export const SHORT_MAX_S = 180
/** More than this on one screen is hard to read on a phone. */
const MAX_WORDS = 14
/** Languages written without spaces are split by length instead. */
const MAX_LETTERS = 90
/** Nothing is on screen for less, and the last screen holds a little longer. */
const MIN_S = 1.5
const LAST_HOLD_S = 1.2

export const PACES = [
  { id: 'relaxed', name: 'Relaxed', wps: 2.1 },
  { id: 'normal', name: 'Normal', wps: 2.8 },
  { id: 'quick', name: 'Quick', wps: 3.7 },
] as const
export type Pace = (typeof PACES)[number]['id']

export interface SceneWord { text: string; at: number; loud: boolean }
export interface Scene { start: number; end: number; words: SceneWord[] }

const wordsOf = (s: string) => s.split(/\s+/).filter(Boolean)
/** A word's share of the reading. Long words, and text with no spaces, take longer. */
const weight = (w: string) => 0.6 + 0.4 * Math.max(1, Array.from(w).length / 5)

/** Sentences, keeping their punctuation. "3.5", "socialmate.studio" and "e.g." don't end one. */
function sentences(line: string): string[] {
  const out: string[] = []
  let from = 0
  // The end of a sentence: its marks, any closing quote, then a space or the end; or a full-width mark, which takes no space.
  const end = /[.!?…]+["'”’)\]\u0002]*(?=\s|$)|[。！？]+[”’」』）]*/g
  for (let m = end.exec(line); m; m = end.exec(line)) {
    const at = m.index + m[0].length, said = line.slice(from, at)
    if (/^\.\u0002?$/.test(m[0]) && /(?:^|\s)(?:[A-Za-z]|e\.g|i\.e|vs|mr|mrs|ms|dr|st|no)\.$/i.test(said) && line.slice(at).trim()) continue
    out.push(said); from = at
  }
  out.push(line.slice(from))
  return out.map(s => s.trim()).filter(Boolean)
}

/** A sentence too long for one screen, broken at its commas when that comes out even, and evenly when not. */
function fit(sentence: string): string[] {
  const words = wordsOf(sentence).flatMap(w => {
    const letters = Array.from(w)
    if (letters.length <= MAX_LETTERS) return [w]
    return Array.from({ length: Math.ceil(letters.length / 24) }, (_, i) => letters.slice(i * 24, i * 24 + 24).join(''))
  })
  const size = (list: string[]) => list.reduce((n, w) => n + Array.from(w).length + 1, 0)
  const small = (list: string[]) => list.length <= MAX_WORDS && size(list) <= MAX_LETTERS
  if (small(words)) return [words.join(' ')]
  const parts = Math.max(Math.ceil(words.length / MAX_WORDS), Math.ceil(size(words) / MAX_LETTERS))
  const want = Math.ceil(words.length / parts)
  const out: string[] = []
  let now: string[] = []
  words.forEach((w, i) => {
    if (now.length && !small([...now, w])) { out.push(now.join(' ')); now = [] }
    now.push(w)
    const left = words.length - i - 1
    const pause = /[,;:，、；：–—]$/.test(w) && now.length >= Math.min(4, want - 2)
    if (left > 2 && (now.length >= want || pause)) { out.push(now.join(' ')); now = [] }
  })
  if (now.length) out.push(now.join(' '))
  return out
}

// *Stars* around words color them. They become two invisible marks before the
// text is split, so a pair that crosses two screens still works, and a star
// that isn't part of a pair (5 * 3) stays a star.
const ON = '\u0001', OFF = '\u0002'
// Built from a string: this project's compile target refuses the `u` flag on a literal.
const PAIR = new RegExp('(^|[\\s"\'“(])\\*(?=[^\\s*])([^*\\n]*[^\\s*])\\*(?![\\p{L}\\p{N}*])', 'gu')
const mark = (text: string) => text.replace(/[\u0001\u0002]/g, '').replace(PAIR, `$1${ON}$2${OFF}`)
const plain = (s: string) => s.replace(/[\u0001\u0002]/g, '')

/** A few short words. Counted in letters too: a whole Japanese sentence is one "word". */
const brief = (s: string, words: number) => wordsOf(s).length <= words && !/[。！？]/.test(s) && Array.from(s).length <= words * 10

function marked(text: string): string[] {
  const out: string[] = []
  for (const line of mark(text.slice(0, MAX_CHARS)).split(/\r?\n/)) {
    const mine: string[] = []
    for (const s of sentences(line.trim())) {
      const last = mine[mine.length - 1]
      // "Yes. Really." reads as one beat, not two flashes. Never across a line break.
      if (last !== undefined && brief(last, 2) && brief(s, 3)) mine[mine.length - 1] = `${last} ${s}`
      else mine.push(...fit(s))
    }
    out.push(...mine)
  }
  return out
}

/** The screens, in order. A line break always starts a new one. */
export const screensOf = (text: string): string[] => marked(text).map(plain)

/** Each screen's words, and which to color: starred, with a number in it, or in capitals. */
function wordsByScreen(text: string): { text: string; loud: boolean }[][] {
  let on = false
  return marked(text).map(screen => wordsOf(screen).map(raw => {
    if (raw.includes(ON)) on = true
    const loud = on, word = plain(raw), caps = word.replace(/[^A-Za-z]/g, '')
    if (raw.includes(OFF)) on = false
    return { text: word, loud: loud || /\d/.test(word) || (caps.length > 1 && caps === caps.toUpperCase()) }
  }).filter(w => w.text))
}

/** The whole video, timed. */
export function scenesOf(text: string, pace: Pace = 'normal'): Scene[] {
  const wps = PACES.find(p => p.id === pace)?.wps ?? 2.8
  const screens = wordsByScreen(text).filter(w => w.length)
  let at = 0
  return screens.map((words, n) => {
    const read = words.reduce((s, w) => s + weight(w.text), 0) / wps
    const long = Math.max(MIN_S, read + 0.7) + (n === screens.length - 1 ? LAST_HOLD_S : 0)
    // Words come in a little faster than they are read, so the last one is up while there is time for it.
    const total = words.reduce((s, w) => s + weight(w.text), 0)
    let said = 0
    const scene = { start: at, end: at + long, words: words.map(w => { const t = at + 0.08 + (said / total) * read * 0.72; said += weight(w.text); return { ...w, at: t } }) }
    at += long
    return scene
  })
}

export const lengthOf = (scenes: Scene[]) => scenes[scenes.length - 1]?.end ?? 0

export function sceneAt(scenes: Scene[], t: number): { scene: Scene; index: number } | null {
  if (!scenes.length) return null
  let i = 0
  while (i < scenes.length - 1 && t >= scenes[i].end) i++
  return { scene: scenes[i], index: i }
}

/** A caption to start from: the words themselves, without the stars. */
export const captionOf = (text: string) => screensOf(text).join(' ').slice(0, 2200)
