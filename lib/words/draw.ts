// What a words video looks like. The preview and the finished file both call
// drawWords, the way the clip maker's do (lib/clips/look.ts). Text sits in the
// band TikTok leaves clear, and the first screen is whole from the first frame,
// because that frame is the cover people see on a profile.
import { DESIGN_W, coverCrop, wrapText, type Source } from '@/lib/video/scene'
import { lengthOf, sceneAt, type Scene, type SceneWord } from './script'

type Ctx = CanvasRenderingContext2D

export const LOOKS = [
  { id: 'color', name: 'Big words', note: 'Bold words on color' },
  { id: 'photos', name: 'Your photos', note: 'Words over your pictures' },
  { id: 'tomo', name: 'Tomo says it', note: 'Our fox, with a speech bubble' },
] as const
export type Look = (typeof LOOKS)[number]['id']

/** `ink` is the words, `loud` the colored ones. Both are held to a readable contrast by the tests. */
export const PALETTES = [
  { id: 'night', name: 'Night', from: '#0B1026', to: '#2A1B5E', ink: '#FFFFFF', loud: '#FFD60A' },
  { id: 'ember', name: 'Ember', from: '#7A1220', to: '#3A0A2E', ink: '#FFFFFF', loud: '#FFC857' },
  { id: 'forest', name: 'Forest', from: '#06382F', to: '#0B5A46', ink: '#FFFFFF', loud: '#FFE066' },
  { id: 'ocean', name: 'Ocean', from: '#06304F', to: '#0A4F86', ink: '#FFFFFF', loud: '#7DF0D0' },
  { id: 'paper', name: 'Paper', from: '#FFF8E7', to: '#FBE6C2', ink: '#1B1712', loud: '#B4281E' },
  { id: 'blossom', name: 'Blossom', from: '#FFE3EE', to: '#E9DDFF', ink: '#3A1230', loud: '#B3125F' },
] as const
export type Palette = (typeof PALETTES)[number]

export interface TomoPoses { talk: CanvasImageSource; rest: CanvasImageSource; blink: CanvasImageSource; happy: CanvasImageSource }

export interface WordsScene {
  scenes: Scene[]
  look: Look
  palette: Palette
  photos: Source[]
  tomo: TomoPoses | null
  font: string
}

export const MAX_PHOTOS = 12
const POP_S = 0.16
const FADE_S = 0.35

/** Which photo is up, how far through its turn it is, and how much of the one before still shows. */
export function photoAt(scenes: Scene[], count: number, t: number): { index: number; share: number; before: number } {
  const total = lengthOf(scenes)
  if (count < 1 || !(total > 0)) return { index: 0, share: 0, before: 0 }
  // Photos change with the words when there are enough screens, and evenly when there are more photos than screens.
  const starts = Array.from({ length: count }, (_, i) => (count <= scenes.length ? scenes[Math.floor((i * scenes.length) / count)].start : (i / count) * total))
  let index = 0
  while (index < count - 1 && t >= starts[index + 1]) index++
  const end = starts[index + 1] ?? total
  return {
    index, share: Math.min(1, Math.max(0, (t - starts[index]) / Math.max(0.1, end - starts[index]))),
    before: index === 0 ? 0 : Math.max(0, 1 - (t - starts[index]) / FADE_S),
  }
}

interface Fitted { size: number; lines: SceneWord[][] }
const fitted = new Map<string, Fitted>()

/** The largest letters that fit the box, with whole words. Worked out once per screen, not once per frame. */
export function fitWords(measure: (s: string, size: number) => number, words: SceneWord[], w: number, h: number, most: number, least: number): Fitted {
  const text = words.map(x => x.text)
  const wrap = (size: number) => {
    const lines: SceneWord[][] = [[]]
    let used = 0
    const gap = measure(' ', size)
    for (const x of words) {
      const width = measure(x.text, size)
      if (used && used + gap + width > w) { lines.push([]); used = 0 }
      lines[lines.length - 1].push(x)
      used += (used ? gap : 0) + width
    }
    return lines
  }
  let size = most
  for (; size > least; size -= 3) {
    if (Math.max(...text.map(x => measure(x, size))) > w) continue
    if (wrap(size).length * size * 1.2 <= h) break
  }
  size = Math.max(size, least)
  // A link longer than the frame at the smallest size is broken inside rather than running off it.
  const whole = text.every(x => measure(x, size) <= w)
  if (whole) return { size, lines: wrap(size) }
  const split = words.flatMap(x => (measure(x.text, size) <= w ? [x] : wrapText(s => measure(s, size), x.text, w).map(text => ({ ...x, text }))))
  words = split
  return { size, lines: wrap(size) }
}

function drawScreen(ctx: Ctx, scene: Scene, first: boolean, t: number, box: { x: number; y: number; w: number; h: number }, k: number, c: { ink: string; loud: string; font: string; outline: boolean; most: number }) {
  const key = `${c.font}|${box.w}|${box.h}|${c.most}|${scene.start}|${scene.words.map(x => x.text).join(' ')}`
  let fit = fitted.get(key)
  if (!fit) {
    if (fitted.size > 400) fitted.clear()
    fit = fitWords((s, size) => { ctx.font = `900 ${size}px ${c.font}`; return ctx.measureText(s).width }, scene.words, box.w, box.h, c.most * k, 34 * k)
    fitted.set(key, fit)
  }
  const { size, lines } = fit, lineH = size * 1.2
  ctx.save()
  ctx.font = `900 ${size}px ${c.font}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  const gap = ctx.measureText(' ').width
  const top = box.y + (box.h - lines.length * lineH) / 2
  lines.forEach((line, r) => {
    const widths = line.map(x => ctx.measureText(x.text).width)
    let x = box.x + (box.w - widths.reduce((n, v) => n + v, 0) - gap * (line.length - 1)) / 2
    line.forEach((word, i) => {
      const into = first ? 1 : Math.min(1, Math.max(0, (t - word.at) / POP_S))
      if (into > 0) {
        const eased = 1 - (1 - into) ** 3, s = 0.72 + 0.28 * eased
        ctx.save()
        ctx.globalAlpha = eased
        ctx.translate(x + widths[i] / 2, top + lineH * (r + 0.5))
        ctx.scale(s, s)
        if (c.outline) { ctx.lineWidth = Math.max(3, size / 9); ctx.strokeStyle = 'rgba(0,0,0,0.88)'; ctx.strokeText(word.text, 0, 0) }
        ctx.fillStyle = word.loud ? c.loud : c.ink
        ctx.fillText(word.text, 0, 0)
        ctx.restore()
      }
      x += widths[i] + gap
    })
  })
  ctx.restore()
}

/** Color with two soft lights drifting through it, slowly enough never to pull at the eye. */
function drawColor(ctx: Ctx, p: Palette, t: number, w: number, h: number) {
  const fill = ctx.createLinearGradient(0, 0, w * 0.6, h)
  fill.addColorStop(0, p.from)
  fill.addColorStop(1, p.to)
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, w, h)
  for (const [x, y, r, color] of [
    [0.2 + 0.1 * Math.sin(t * 0.25), 0.16 + 0.05 * Math.cos(t * 0.2), 0.75, p.to],
    [0.85 + 0.08 * Math.cos(t * 0.22), 0.82 + 0.05 * Math.sin(t * 0.18), 0.85, p.from],
  ] as const) {
    const glow = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w)
    glow.addColorStop(0, `${color}CC`)
    glow.addColorStop(1, `${color}00`)
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
  }
}

function drawPhotos(ctx: Ctx, s: WordsScene, t: number, w: number, h: number) {
  const { index, share, before } = photoAt(s.scenes, s.photos.length, t)
  const one = (i: number, progress: number, alpha: number) => {
    const p = s.photos[i]
    if (!p || !(p.w > 0 && p.h > 0)) return
    const c = coverCrop(p.w, p.h, w, h, 0.5, 0.5, 1 + 0.07 * progress)
    ctx.globalAlpha = alpha
    ctx.drawImage(p.image, c.x, c.y, c.w, c.h, 0, 0, w, h)
    ctx.globalAlpha = 1
  }
  ctx.imageSmoothingQuality = 'high'
  one(index, share, 1)
  if (before > 0) one(index - 1, 1, before)
  // Dark enough behind the words to read them over a white sky.
  const shade = ctx.createLinearGradient(0, 0, 0, h)
  for (const [at, a] of [[0, 0.3], [0.2, 0.5], [0.65, 0.5], [1, 0.25]] as const) shade.addColorStop(at, `rgba(0,0,0,${a})`)
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
}

/** Tomo's mouth moves while words are arriving and rests when they stop. She smiles on the last screen. */
export function tomoPose(scenes: Scene[], t: number): keyof TomoPoses {
  const now = sceneAt(scenes, t)
  if (!now) return 'rest'
  const last = now.scene.words[now.scene.words.length - 1].at + 0.35
  if (t < last) return Math.floor((t - now.scene.start) / 0.13) % 2 === 0 ? 'talk' : 'rest'
  if (now.index === scenes.length - 1) return 'happy'
  return t % 3.6 < 0.13 ? 'blink' : 'rest'
}

/** One finished frame, `t` seconds in. */
export function drawWords(ctx: Ctx, s: WordsScene, t: number, w: number, h: number) {
  const k = w / DESIGN_W, now = sceneAt(s.scenes, t)
  const photos = s.look === 'photos' && s.photos.length > 0
  ctx.globalAlpha = 1
  if (photos) drawPhotos(ctx, s, t, w, h)
  else drawColor(ctx, s.palette, t, w, h)

  if (s.look === 'tomo') {
    const bubble = { x: w * 0.08, y: h * 0.12, w: w * 0.84, h: h * 0.33 }, side = w * 0.6
    if (now) {
      ctx.save()
      ctx.fillStyle = '#FFFFFF'
      ctx.shadowColor = 'rgba(30,10,30,0.25)'
      ctx.shadowBlur = 24 * k
      ctx.shadowOffsetY = 8 * k
      ctx.beginPath()
      ctx.roundRect(bubble.x, bubble.y, bubble.w, bubble.h, 36 * k)
      // The same way round as the box, or the two cancel out where they overlap.
      ctx.moveTo(w * 0.56, bubble.y + bubble.h - 2 * k)
      ctx.lineTo(w * 0.5, bubble.y + bubble.h + 34 * k)
      ctx.lineTo(w * 0.45, bubble.y + bubble.h - 2 * k)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      const pad = 30 * k
      drawScreen(ctx, now.scene, now.index === 0, t, { x: bubble.x + pad, y: bubble.y + pad, w: bubble.w - pad * 2, h: bubble.h - pad * 2 }, k, { ink: '#2A1024', loud: '#B3125F', font: s.font, outline: false, most: 84 })
    }
    const pose = s.tomo?.[tomoPose(s.scenes, t)]
    if (pose) ctx.drawImage(pose, (w - side) / 2, h * 0.485 + 5 * k * Math.sin(t * 1.7), side, side)
    return
  }
  if (!now) return
  drawScreen(ctx, now.scene, now.index === 0, t, { x: w * 0.09, y: h * 0.14, w: w * 0.82, h: h * 0.56 }, k, photos
    ? { ink: '#FFFFFF', loud: '#FFD60A', font: s.font, outline: true, most: 116 }
    : { ink: s.palette.ink, loud: s.palette.loud, font: s.font, outline: false, most: 124 })
}
