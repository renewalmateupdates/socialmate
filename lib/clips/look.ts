// What a finished clip looks like. The clip maker's preview and its export both
// call drawClip, so the file is what was on screen.
import { drawCaptions, type CaptionLook, type Line } from './captions'
import { CAM_SHARE, drawFraming, drawImages, drawTextBlock, type ImageOverlay, type Layout, type Rect, type Source } from '@/lib/video/scene'

export interface ClipLook {
  layout: Layout
  /** Which part of a wide video stays when the sides are cut, 0 to 1. */
  focusX: number
  /** Where the camera is in the recording, for Cam + game. */
  cam: Rect
  captions: CaptionLook & { on: boolean }
  titleColor: string
  titleBox: boolean
  /** Seconds the title stays; 0 means the whole clip. */
  titleFor: number
}

export const LAYOUTS: { id: Layout; name: string; note: string }[] = [
  { id: 'blur', name: 'Blur', note: 'Whole picture, soft backdrop' },
  { id: 'fill', name: 'Fill', note: 'Fills the phone, sides cut' },
  { id: 'punch', name: 'Punch in', note: 'Fills, and slowly moves closer' },
  { id: 'split', name: 'Cam + game', note: 'Your camera on top, game below' },
  { id: 'original', name: 'As it is', note: 'Whole picture, black bars' },
]

export const CAM_SPOTS: { name: string; rect: Rect }[] = [
  { name: 'Top left', rect: { x: 0, y: 0, w: 0.26, h: 0.3 } },
  { name: 'Top right', rect: { x: 0.74, y: 0, w: 0.26, h: 0.3 } },
  { name: 'Bottom left', rect: { x: 0, y: 0.7, w: 0.26, h: 0.3 } },
  { name: 'Bottom right', rect: { x: 0.74, y: 0.7, w: 0.26, h: 0.3 } },
]

export const DEFAULT_LOOK: ClipLook = {
  layout: 'blur', focusX: 0.5, cam: CAM_SPOTS[2].rect,
  captions: { on: true, style: 'bold', color: '#FFD60A', y: 0.64, size: 50 },
  titleColor: '#FFFFFF', titleBox: true, titleFor: 0,
}

const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)

/** A saved look read back. Anything missing or strange falls back to the default. */
export function readLook(raw: string | null): ClipLook {
  const d = DEFAULT_LOOK
  try {
    const v = JSON.parse(raw ?? '') as Partial<ClipLook>
    const c: Partial<ClipLook['captions']> = v.captions ?? {}, cam: Partial<Rect> = v.cam ?? {}
    const w = num(cam.w, 0.08, 1, d.cam.w), h = num(cam.h, 0.08, 1, d.cam.h)
    const color = (x: unknown, or: string) => (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) ? x : or)
    return {
      layout: LAYOUTS.some(l => l.id === v.layout) ? v.layout! : d.layout,
      focusX: num(v.focusX, 0, 1, d.focusX),
      cam: { x: num(cam.x, 0, 1 - w, d.cam.x), y: num(cam.y, 0, 1 - h, d.cam.y), w, h },
      captions: {
        on: typeof c.on === 'boolean' ? c.on : d.captions.on,
        style: c.style === 'box' || c.style === 'plain' ? c.style : 'bold',
        color: color(c.color, d.captions.color), y: num(c.y, 0.15, 0.85, d.captions.y), size: num(c.size, 28, 80, d.captions.size),
      },
      titleColor: color(v.titleColor, d.titleColor),
      titleBox: typeof v.titleBox === 'boolean' ? v.titleBox : d.titleBox,
      titleFor: num(v.titleFor, 0, 10, d.titleFor),
    }
  } catch { return d }
}

export interface ClipScene {
  start: number
  end: number
  title: string
  lines: Line[]
  look: ClipLook
  images: ImageOverlay[]
  font: string
}

/** One finished frame, at `t` seconds into the recording. */
export function drawClip(ctx: CanvasRenderingContext2D, src: Source, t: number, w: number, h: number, c: ClipScene) {
  const into = t - c.start
  drawFraming(ctx, src, w, h, {
    layout: c.look.layout, focusX: c.look.focusX, cam: c.look.cam, progress: into / Math.max(0.1, c.end - c.start),
  })
  drawImages(ctx, c.images, into, w, h)
  if (c.title.trim() && (c.look.titleFor === 0 || into < c.look.titleFor)) {
    // Over a face is the one place a title can't go: in Cam + game it sits just under the camera.
    drawTextBlock(ctx, {
      text: c.title, position: 'top', color: c.look.titleColor, size: 44, box: c.look.titleBox,
      ...(c.look.layout === 'split' && { top: CAM_SHARE + 0.015 }),
    }, w, h, c.font)
  }
  if (c.look.captions.on) drawCaptions(ctx, c.lines, t, w, h, c.look.captions, c.font)
}
