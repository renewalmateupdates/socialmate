'use client'
// Shows a still of the recording with a box over the camera, for Cam + game:
// drag it onto your face, drag the corner to size it.
import { useRef } from 'react'
import { CAM_SPOTS } from '@/lib/clips/look'
import type { Rect } from '@/lib/video/scene'

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export default function CamBox({ still, ratio, cam, onChange }: { still: string | null; ratio: number; cam: Rect; onChange: (r: Rect) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ mode: 'move' | 'size'; px: number; py: number; from: Rect } | null>(null)
  const now = cam

  const begin = (e: React.PointerEvent, mode: 'move' | 'size') => {
    e.preventDefault(); e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { mode, px: e.clientX, py: e.clientY, from: now }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current, b = box.current?.getBoundingClientRect()
    if (!d || !b) return
    const dx = (e.clientX - d.px) / b.width, dy = (e.clientY - d.py) / b.height
    const next = d.mode === 'move'
      ? { ...d.from, x: clamp(d.from.x + dx, 0, 1 - d.from.w), y: clamp(d.from.y + dy, 0, 1 - d.from.h) }
      : { ...d.from, w: clamp(d.from.w + dx, 0.08, 1 - d.from.x), h: clamp(d.from.h + dy, 0.08, 1 - d.from.y) }
    onChange(next)
  }
  const key = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]
    if (!by) return
    e.preventDefault()
    onChange({ ...now, x: clamp(now.x + by[0], 0, 1 - now.w), y: clamp(now.y + by[1], 0, 1 - now.h) })
  }

  return (
    <div>
      <p className="mb-2 text-xs text-ink-muted">Put the box over your camera. Drag it to move it, drag its corner to size it.</p>
      <div ref={box} className="relative touch-none overflow-hidden rounded-lg border border-edge bg-black" style={{ aspectRatio: String(ratio) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {still && <img src={still} alt="" className="absolute inset-0 h-full w-full object-fill opacity-90" draggable={false} />}
        <div role="button" tabIndex={0} aria-label="Your camera. Arrow keys move it." onPointerDown={e => begin(e, 'move')} onPointerMove={move} onPointerUp={() => { drag.current = null }} onKeyDown={key}
          className="absolute cursor-move border-2 border-[#fe2c55] bg-[#fe2c55]/10" style={{ left: `${now.x * 100}%`, top: `${now.y * 100}%`, width: `${now.w * 100}%`, height: `${now.h * 100}%` }}>
          <span onPointerDown={e => begin(e, 'size')} onPointerMove={move} onPointerUp={() => { drag.current = null }} className="absolute -bottom-4 -right-4 flex h-9 w-9 cursor-nwse-resize items-center justify-center" aria-hidden="true">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-white bg-[#fe2c55]" />
          </span>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {CAM_SPOTS.map(s => (
          <button key={s.name} type="button" onClick={() => onChange(s.rect)} className="min-h-[40px] rounded-lg border border-edge px-2 text-xs font-semibold text-ink-body hover:border-edge-lit">{s.name}</button>
        ))}
      </div>
    </div>
  )
}
