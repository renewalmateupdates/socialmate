'use client'
// Boxes over the preview for the pictures on it: drag to move, drag the corner
// to resize. The picture itself is drawn by the canvas underneath, so what is
// dragged is exactly what the finished video holds.
import { useRef } from 'react'
import { overlayRect, placeOverlay, showsAt, type ImageOverlay } from '@/lib/video/scene'

export interface OverlayHandlesProps {
  images: ImageOverlay[]
  onChange: (next: ImageOverlay[]) => void
  selected: string | null
  onSelect: (id: string | null) => void
  time: number
}

export default function OverlayHandles({ images, onChange, selected, onSelect, time }: OverlayHandlesProps) {
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; mode: 'move' | 'size'; px: number; py: number; from: ImageOverlay } | null>(null)

  const begin = (e: React.PointerEvent, o: ImageOverlay, mode: 'move' | 'size') => {
    e.preventDefault(); e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: o.id, mode, px: e.clientX, py: e.clientY, from: o }
    onSelect(o.id)
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current, box = frame.current?.getBoundingClientRect()
    if (!d || !box) return
    const dx = (e.clientX - d.px) / box.width, dy = (e.clientY - d.py) / box.height
    const next = d.mode === 'move' ? placeOverlay(d.from, { x: d.from.x + dx, y: d.from.y + dy }) : placeOverlay(d.from, { size: d.from.size + dx * 2 })
    onChange(images.map(o => (o.id === d.id ? next : o)))
  }
  const end = () => { drag.current = null }

  const nudge = (e: React.KeyboardEvent, o: ImageOverlay) => {
    const by = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]
    if (!by) return
    // Studio's own arrow keys step the video a frame.
    e.preventDefault(); e.stopPropagation()
    onChange(images.map(x => (x.id === o.id ? placeOverlay(o, { x: o.x + by[0], y: o.y + by[1] }) : x)))
  }

  return (
    <div ref={frame} className="pointer-events-none absolute inset-0">
      {images.filter(o => showsAt(o, time) || o.id === selected).map(o => {
        const r = overlayRect(o, 100, 100 * (16 / 9))
        const on = selected === o.id
        return (
          <div
            key={o.id}
            role="button" tabIndex={0}
            aria-label={`Move ${o.name}. Drag it, or use the arrow keys.`}
            onPointerDown={e => begin(e, o, 'move')} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
            onClick={e => e.stopPropagation()} onKeyDown={e => nudge(e, o)}
            className={`pointer-events-auto absolute cursor-move touch-none outline-offset-0 ${on ? 'outline outline-2 outline-[#fe2c55]' : 'hover:outline hover:outline-1 hover:outline-white/60'}`}
            style={{ left: `${r.x}%`, top: `${(r.y / (100 * (16 / 9))) * 100}%`, width: `${r.w}%`, height: `${(r.h / (100 * (16 / 9))) * 100}%` }}
          >
            {on && (
              <span
                onPointerDown={e => begin(e, o, 'size')} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
                className="absolute -bottom-4 -right-4 flex h-8 w-8 cursor-nwse-resize touch-none items-center justify-center"
              >
                <span className="h-3.5 w-3.5 rounded-full border-2 border-white bg-[#fe2c55]" />
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
