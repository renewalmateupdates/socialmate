// What a finished frame looks like. Video Studio's preview, the clip maker's
// preview and every export call these same functions, so what someone sees is
// what the file holds (Dec 23, 2026: Studio drew its text and filter twice on
// screen, and squashed a wide video into the tall frame, on screen and in the
// finished file).
//
// Nothing here touches the DOM beyond the 2D context it is handed, so the
// geometry is tested in scripts/test-video-scene.mjs without a browser.

/** Sizes below (text, padding) are written for a canvas this wide and scale with it. */
export const DESIGN_W = 720

export interface Rect { x: number; y: number; w: number; h: number }

/** One frame of the source: a <video>, or a canvas from the decoder. */
export interface Source { image: CanvasImageSource; w: number; h: number }

export type Layout = 'original' | 'blur' | 'fill' | 'punch' | 'split'

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** Where a source sits when all of it has to show. */
export function containRect(sw: number, sh: number, dw: number, dh: number): Rect {
  const s = Math.min(dw / sw, dh / sh)
  const w = sw * s, h = sh * s
  return { x: (dw - w) / 2, y: (dh - h) / 2, w, h }
}

/**
 * The part of the source that fills the whole destination. `focus` says which
 * part stays when some has to go (0 is the left or top edge, 1 the right or
 * bottom), and `zoom` above 1 takes a smaller part.
 */
export function coverCrop(sw: number, sh: number, dw: number, dh: number, focusX = 0.5, focusY = 0.5, zoom = 1): Rect {
  const s = Math.max(dw / sw, dh / sh) * Math.max(1, zoom)
  const w = dw / s, h = dh / s
  return { x: (sw - w) * clamp(focusX, 0, 1), y: (sh - h) * clamp(focusY, 0, 1), w, h }
}

/** Tall enough to fill a phone already: within 2% of 9:16. */
export function isVertical(sw: number, sh: number): boolean {
  return sw > 0 && sh > 0 && Math.abs(sw / sh - 9 / 16) < 0.02
}

export interface Framing {
  layout: Layout
  /** Which part stays when the sides are cut, 0 to 1. */
  focusX?: number
  /** The camera box in a Cam + game layout, as fractions of the source. */
  cam?: Rect
  /** How far into the clip this frame is, 0 to 1. Punch in zooms with it. */
  progress?: number
}

/** The share of a Cam + game clip the camera takes, from the top. */
export const CAM_SHARE = 0.36
/** How far Punch in has zoomed by the end. */
export const PUNCH_ZOOM = 1.16

function part(ctx: Ctx, src: Source, from: Rect, to: Rect) {
  ctx.drawImage(src.image, from.x, from.y, from.w, from.h, to.x, to.y, to.w, to.h)
}

let blurPad: HTMLCanvasElement | OffscreenCanvas | null = null

/** A soft backdrop: drawn tiny and stretched, because Safari's canvas has no blur. */
function backdrop(ctx: Ctx, src: Source, w: number, h: number) {
  if (!blurPad) {
    blurPad = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(18, 32) : Object.assign(document.createElement('canvas'), { width: 18, height: 32 })
  }
  const pad = blurPad.getContext('2d') as Ctx | null
  if (!pad) return
  pad.imageSmoothingEnabled = true
  part(pad, src, coverCrop(src.w, src.h, 18, 32), { x: 0, y: 0, w: 18, h: 32 })
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(blurPad as CanvasImageSource, 0, 0, w, h)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.fillRect(0, 0, w, h)
}

/** Draws one source frame into the finished frame. */
export function drawFraming(ctx: Ctx, src: Source, w: number, h: number, f: Framing) {
  if (!(src.w > 0 && src.h > 0)) return
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  const all: Rect = { x: 0, y: 0, w: src.w, h: src.h }

  if (f.layout === 'split' && f.cam) {
    const camH = Math.round(h * CAM_SHARE)
    const cam = { x: f.cam.x * src.w, y: f.cam.y * src.h, w: f.cam.w * src.w, h: f.cam.h * src.h }
    const inCam = coverCrop(cam.w, cam.h, w, camH)
    part(ctx, src, { x: cam.x + inCam.x, y: cam.y + inCam.y, w: inCam.w, h: inCam.h }, { x: 0, y: 0, w, h: camH })
    part(ctx, src, coverCrop(src.w, src.h, w, h - camH, f.focusX), { x: 0, y: camH, w, h: h - camH })
    return
  }
  if (f.layout === 'fill' || f.layout === 'punch') {
    const zoom = f.layout === 'punch' ? 1 + (PUNCH_ZOOM - 1) * clamp(f.progress ?? 0, 0, 1) : 1
    part(ctx, src, coverCrop(src.w, src.h, w, h, f.focusX, 0.5, zoom), { x: 0, y: 0, w, h })
    return
  }
  if (f.layout === 'blur') backdrop(ctx, src, w, h)
  part(ctx, src, all, containRect(src.w, src.h, w, h))
}

/**
 * Lines that fit, broken between words. A word wider than the whole line (a
 * long link) is broken inside, so nothing runs off the frame. No text is ever
 * dropped.
 */
export function wrapText(measure: (s: string) => number, text: string, maxWidth: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (measure(next) <= maxWidth) { line = next; continue }
      if (line) out.push(line)
      line = ''
      let rest = Array.from(word)
      while (rest.length > 1 && measure(rest.join('')) > maxWidth) {
        let n = rest.length - 1
        while (n > 1 && measure(rest.slice(0, n).join('')) > maxWidth) n--
        out.push(rest.slice(0, n).join(''))
        rest = rest.slice(n)
      }
      line = rest.join('')
    }
    if (line) out.push(line)
  }
  return out
}

export interface TextBlock {
  text: string
  position: 'top' | 'center' | 'bottom'
  color: string
  /** Size on a 720-wide frame. */
  size: number
  /** A dark box behind the words, or an outline around them. */
  box: boolean
  /** Where 'top' starts, as a share of the height, when not the usual place. */
  top?: number
}

/** The band TikTok leaves clear (components/tiktok/SafeAreaOverlay.tsx). */
const TEXT_TOP = 0.12
const TEXT_BOTTOM = 0.72

export function drawTextBlock(ctx: Ctx, t: TextBlock, w: number, h: number, font: string) {
  if (!t.text.trim()) return
  const k = w / DESIGN_W
  const size = t.size * k
  const lineH = size * 1.32
  ctx.save()
  ctx.font = `700 ${size}px ${font}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const lines = wrapText(s => ctx.measureText(s).width, t.text, w * 0.86)
  const total = lines.length * lineH
  const top = t.position === 'top' ? h * (t.top ?? TEXT_TOP)
    : t.position === 'center' ? (h - total) / 2
    : h * TEXT_BOTTOM - total
  lines.forEach((line, i) => {
    const y = top + lineH * (i + 0.5)
    if (t.box) {
      const half = ctx.measureText(line).width / 2 + 14 * k
      ctx.fillStyle = 'rgba(0,0,0,0.6)'
      ctx.beginPath()
      ctx.roundRect(w / 2 - half, y - lineH / 2, half * 2, lineH, 8 * k)
      ctx.fill()
    } else {
      ctx.lineJoin = 'round'
      ctx.lineWidth = Math.max(2, size / 7)
      ctx.strokeStyle = t.color === '#000000' ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)'
      ctx.strokeText(line, w / 2, y)
    }
    ctx.fillStyle = t.color
    ctx.fillText(line, w / 2, y)
  })
  ctx.restore()
}

/** A picture placed over the video. Position and size are fractions of the frame. */
export interface ImageOverlay {
  id: string
  name: string
  image: CanvasImageSource
  /** Width over height. */
  ratio: number
  /** The middle of the picture. */
  x: number
  y: number
  /** Width as a share of the frame's width. */
  size: number
  opacity: number
  /** Seconds into the source video. `end` null means until the end. */
  start: number
  end: number | null
}

export const IMAGE_MIN = 0.08
export const IMAGE_MAX = 1
export const MAX_IMAGES = 8

/** Where a picture lands, in the units of a w by h frame. */
export function overlayRect(o: Pick<ImageOverlay, 'x' | 'y' | 'size' | 'ratio'>, w: number, h: number): Rect {
  const ow = o.size * w, oh = ow / (o.ratio > 0 ? o.ratio : 1)
  return { x: o.x * w - ow / 2, y: o.y * h - oh / 2, w: ow, h: oh }
}

/** Moved or resized by hand: its middle always stays on the frame, so it can be caught again. */
export function placeOverlay<T extends Pick<ImageOverlay, 'x' | 'y' | 'size'>>(o: T, to: Partial<Pick<ImageOverlay, 'x' | 'y' | 'size'>>): T {
  return {
    ...o,
    x: clamp(to.x ?? o.x, 0, 1),
    y: clamp(to.y ?? o.y, 0, 1),
    size: clamp(to.size ?? o.size, IMAGE_MIN, IMAGE_MAX),
  }
}

export const showsAt = (o: Pick<ImageOverlay, 'start' | 'end'>, t: number) => t >= o.start && (o.end === null || t < o.end)

export function drawImages(ctx: Ctx, overlays: ImageOverlay[], t: number, w: number, h: number) {
  for (const o of overlays) {
    if (!showsAt(o, t)) continue
    const r = overlayRect(o, w, h)
    ctx.save()
    ctx.globalAlpha = clamp(o.opacity, 0, 1)
    ctx.drawImage(o.image, r.x, r.y, r.w, r.h)
    ctx.restore()
  }
}
