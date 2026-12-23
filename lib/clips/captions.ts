// Words with times, turned into captions that light up as they are said. Pure:
// lib/clips/listen.ts gets the words, this decides what is on screen when.
// Tested in scripts/test-clip-captions.mjs.
import { DESIGN_W } from '@/lib/video/scene'

/** Times are seconds into the source recording. */
export interface Word { text: string; start: number; end: number }
export interface Line { id: string; words: Word[] }

export type CaptionStyle = 'bold' | 'box' | 'plain'
export const CAPTION_STYLES: { id: CaptionStyle; name: string }[] = [
  { id: 'bold', name: 'Bold' }, { id: 'box', name: 'Box' }, { id: 'plain', name: 'Plain' },
]

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/**
 * The speech model's own output, made safe to draw: sound labels such as
 * [Music] dropped, missing or backwards times mended, nothing past the clip.
 */
export function cleanWords(raw: { text: string; start: number | null; end: number | null }[], from: number, to: number): Word[] {
  const out: Word[] = []
  let noise = false
  for (const w of raw) {
    let text = w.text.replace(/\s+/g, ' ').trim()
    if (/^[[(*♪]/.test(text)) noise = true
    if (noise) { if (/[\])*♪]$/.test(text)) noise = false; continue }
    text = text.replace(/[♪*]/g, '')
    if (!text || /^[\s.,!?%:;'"…-]*$/.test(text)) {
      // A lone "%" or "..." belongs to the word before it.
      if (text && out.length) out[out.length - 1].text += text
      continue
    }
    const prev = out[out.length - 1]
    const start = Math.max(prev ? prev.start + 0.02 : from, from + (w.start ?? (prev ? prev.end - from : 0)))
    if (start >= to) break
    // The model sometimes gives a clip's last word ten seconds.
    const end = Math.min(to, start + 1.6, Math.max(start + 0.08, from + (w.end ?? start - from + 0.4)))
    if (prev && prev.end > start) prev.end = start
    out.push({ text, start, end })
  }
  return out
}

const id = (w: Word) => `l${Math.round(w.start * 1000)}`

/** Short lines, a few words each, broken at pauses and the ends of sentences. */
export function toLines(words: Word[], { maxWords = 4, maxChars = 20 } = {}): Line[] {
  const lines: Line[] = []
  let cur: Word[] = []
  const flush = () => { if (cur.length) lines.push({ id: id(cur[0]), words: cur }); cur = [] }
  for (const w of words) {
    const last = cur[cur.length - 1]
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length
    if (last && (cur.length >= maxWords || chars > maxChars || w.start - last.end > 0.7 || /[.!?]$/.test(last.text))) flush()
    cur.push(w)
  }
  flush()
  return lines
}

/** A corrected line keeps its time; its words share it by length. */
export function retext(line: Line, text: string): Line {
  const next = text.split(/\s+/).filter(Boolean)
  if (!next.length) return { ...line, words: [] }
  if (next.length === line.words.length) return { ...line, words: line.words.map((w, i) => ({ ...w, text: next[i] })) }
  const start = line.words[0]?.start ?? 0, end = line.words[line.words.length - 1]?.end ?? start + 1
  const total = next.reduce((n, w) => n + w.length + 1, 0)
  let at = start
  return { ...line, words: next.map(w => { const s = at; at += (end - start) * (w.length + 1) / total; return { text: w, start: s, end: at } }) }
}

/** The line on screen at a moment. It stays through a short pause, never over the next line. */
export function lineAt(lines: Line[], t: number): Line | null {
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]
    if (!l.words.length || t < l.words[0].start - 0.05) continue
    return t < l.words[l.words.length - 1].end + 0.5 ? l : null
  }
  return null
}

export const CAPTION_COLORS = ['#FFD60A', '#4ADE80', '#22D3EE', '#FF5C8A', '#FFFFFF'] as const

export interface CaptionLook {
  style: CaptionStyle
  /** The word being said. */
  color: string
  /** Middle of the captions, as a share of the frame's height. */
  y: number
  /** Letter size on a 720-wide frame. */
  size: number
}

export function drawCaptions(ctx: Ctx, lines: Line[], t: number, w: number, h: number, look: CaptionLook, font: string) {
  const line = lineAt(lines, t)
  if (!line) return
  const k = w / DESIGN_W, size = look.size * k, lineH = size * 1.22
  ctx.save()
  ctx.font = `${look.style === 'plain' ? 700 : 900} ${size}px ${font}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  const shown = line.words.map(x => (look.style === 'bold' ? x.text.toUpperCase() : x.text))
  const gap = ctx.measureText(' ').width
  // Rows that fit, a word at a time, so the word being said can be colored alone.
  const rows: { i: number; width: number }[][] = [[]]
  let used = 0
  shown.forEach((text, i) => {
    const width = ctx.measureText(text).width
    if (used && used + gap + width > w * 0.86) { rows.push([]); used = 0 }
    rows[rows.length - 1].push({ i, width })
    used += (used ? gap : 0) + width
  })
  let now = 0
  line.words.forEach((x, i) => { if (t >= x.start) now = i })
  const top = look.y * h - rows.length * lineH / 2
  rows.forEach((row, r) => {
    const total = row.reduce((n, x) => n + x.width, 0) + gap * (row.length - 1)
    // One word wider than the frame is drawn smaller instead of running off it.
    const fit = Math.min(1, w * 0.92 / total)
    const y = top + lineH * (r + 0.5)
    ctx.save()
    ctx.translate(w / 2, y)
    ctx.scale(fit, fit)
    if (look.style === 'box') {
      ctx.fillStyle = 'rgba(0,0,0,0.72)'
      ctx.beginPath()
      ctx.roundRect(-total / 2 - 14 * k, -lineH / 2, total + 28 * k, lineH, 10 * k)
      ctx.fill()
    }
    let x = -total / 2
    for (const { i, width } of row) {
      if (look.style !== 'box') {
        ctx.lineWidth = Math.max(3, size / (look.style === 'bold' ? 5 : 8))
        ctx.strokeStyle = 'rgba(0,0,0,0.92)'
        ctx.strokeText(shown[i], x, 0)
      }
      ctx.fillStyle = i === now && look.style !== 'plain' ? look.color : '#FFFFFF'
      ctx.fillText(shown[i], x, 0)
      x += width + gap
    }
    ctx.restore()
  })
  ctx.restore()
}
