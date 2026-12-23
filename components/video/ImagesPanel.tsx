'use client'
// Pictures over a video: a logo, a sticker, a screenshot. Free: they are drawn
// into the video in this browser and never uploaded on their own.
import { useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { track } from '@/lib/analytics'
import { IMAGE_MAX, IMAGE_MIN, MAX_IMAGES, overlayRect, placeOverlay, type ImageOverlay } from '@/lib/video/scene'

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`

function open(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('unreadable'))
    img.src = URL.createObjectURL(file)
  })
}

const SPOTS = [
  ['Top left', 0, 0], ['Top right', 1, 0], ['Middle', 0.5, 0.5], ['Bottom left', 0, 1], ['Bottom right', 1, 1],
] as const

export interface ImagesPanelProps {
  images: ImageOverlay[]
  onChange: (next: ImageOverlay[]) => void
  selected: string | null
  onSelect: (id: string | null) => void
  now: () => number
  duration: number
  where: 'studio' | 'clip_maker'
}

export default function ImagesPanel({ images, onChange, selected, onSelect, now, duration, where }: ImagesPanelProps) {
  const [problem, setProblem] = useState('')

  async function add(files: FileList | null) {
    setProblem('')
    const chosen = Array.from(files ?? [])
    if (!chosen.length) return
    const room = MAX_IMAGES - images.length
    if (chosen.length > room) setProblem(`A video takes up to ${MAX_IMAGES} pictures.`)
    const next: ImageOverlay[] = []
    for (const f of chosen.slice(0, Math.max(0, room))) {
      if (!TYPES.includes(f.type)) { setProblem('Use a PNG, JPG, WebP or GIF picture.'); continue }
      try {
        const img = await open(f)
        const w = img.naturalWidth || 512, h = img.naturalHeight || 512
        next.push({ id: crypto.randomUUID(), name: f.name.slice(0, 60), image: img, ratio: w / h, x: 0.5, y: 0.4, size: w / h > 1 ? 0.5 : 0.35, opacity: 1, start: 0, end: null })
      } catch { setProblem('This browser could not open that picture.') }
    }
    if (next.length) {
      onChange([...images, ...next])
      onSelect(next[next.length - 1].id)
      track('image_overlay_added', { count: next.length, where })
    }
  }

  const patch = (id: string, p: Partial<ImageOverlay>) => onChange(images.map(o => (o.id === id ? placeOverlay({ ...o, ...p }, {}) : o)))

  function spot(o: ImageOverlay, fx: number, fy: number) {
    // Clear of the frame's edge, and of the band TikTok's own caption covers.
    const r = overlayRect({ ...o, x: 0, y: 0 }, 9, 16)
    const hw = r.w / 9 / 2, hh = r.h / 16 / 2
    const x = fx === 0.5 ? 0.5 : fx === 0 ? 0.04 + hw : 0.96 - hw
    const y = fy === 0.5 ? 0.45 : fy === 0 ? 0.11 + hh : 0.72 - hh
    patch(o.id, { x, y })
  }

  return (
    <div className="space-y-3">
      <label className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#fe2c55] px-4 text-sm font-bold text-white">
        <ImagePlus size={16} strokeWidth={2} /> Add a picture
        <input type="file" accept={TYPES.join(',')} multiple className="hidden" onClick={e => { e.stopPropagation(); e.currentTarget.value = '' }} onChange={e => void add(e.target.files)} />
      </label>
      <p className="text-xs text-ink-muted">
        {images.length ? 'Drag a picture on the video to move it. Drag its corner to resize it.' : 'Put a logo, a sticker or a screenshot over your video. A PNG with a see-through background works best.'}
      </p>
      {problem && <p role="alert" className="text-xs text-red-400">{problem}</p>}

      {images.map(o => {
        const on = selected === o.id
        return (
          <div key={o.id} className={`space-y-2.5 rounded-xl border p-3 ${on ? 'border-[#fe2c55]/60 bg-[#fe2c55]/5' : 'border-edge/60 bg-panel/60'}`}>
            <div className="flex items-center gap-3">
              <button onClick={() => onSelect(on ? null : o.id)} className="flex min-h-[40px] min-w-0 flex-1 items-center gap-3 text-left">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={(o.image as HTMLImageElement).src} alt="" className="h-9 w-9 shrink-0 rounded-md bg-black/40 object-contain" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-high">{o.name}</span>
              </button>
              <button onClick={() => { onChange(images.filter(x => x.id !== o.id)); if (on) onSelect(null) }} aria-label={`Remove ${o.name}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-red-400">
                <Trash2 size={15} strokeWidth={2} />
              </button>
            </div>
            {on && (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {SPOTS.map(([label, fx, fy]) => (
                    <button key={label} onClick={() => spot(o, fx, fy)} className="min-h-[36px] rounded-lg border border-edge/60 px-2.5 text-xs font-semibold text-ink-body hover:border-edge-lit">{label}</button>
                  ))}
                </div>
                <label className="flex items-center gap-3 text-xs text-ink-muted"><span className="w-14 shrink-0">Size</span>
                  <input type="range" min={IMAGE_MIN * 100} max={IMAGE_MAX * 100} value={Math.round(o.size * 100)} onChange={e => patch(o.id, { size: Number(e.target.value) / 100 })} className="min-w-0 flex-1 accent-[#fe2c55]" />
                </label>
                <label className="flex items-center gap-3 text-xs text-ink-muted"><span className="w-14 shrink-0">Opacity</span>
                  <input type="range" min={10} max={100} value={Math.round(o.opacity * 100)} onChange={e => patch(o.id, { opacity: Number(e.target.value) / 100 })} className="min-w-0 flex-1 accent-[#fe2c55]" />
                </label>
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span>
                    {o.start <= 0 && o.end === null ? 'Shows the whole time' : <>Shows <span className="font-mono text-ink-high">{clock(o.start)}</span> to <span className="font-mono text-ink-high">{clock(o.end ?? duration)}</span></>}
                  </span>
                  <button onClick={() => { const t = now(); patch(o.id, { start: t, end: o.end !== null && o.end <= t ? null : o.end }) }} className="min-h-[36px] rounded-lg border border-edge/60 px-2.5 font-semibold text-ink-body hover:border-edge-lit">Start here</button>
                  <button onClick={() => { const t = now(); if (t > o.start + 0.1) patch(o.id, { end: t }) }} className="min-h-[36px] rounded-lg border border-edge/60 px-2.5 font-semibold text-ink-body hover:border-edge-lit">End here</button>
                  {(o.start > 0 || o.end !== null) && <button onClick={() => patch(o.id, { start: 0, end: null })} className="min-h-[36px] px-2 font-semibold underline">Whole time</button>}
                </div>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
