'use client'
// The clip as it will come out, playing, with its sound drawn underneath and an
// end to drag on each side.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Pause, Play } from 'lucide-react'
import { drawClip, type ClipScene } from '@/lib/clips/look'
import { bars, trimClip, type Sound } from '@/lib/clips/moments'
import { playableCopy } from '@/lib/clips/recording'

const W = 540, H = 960
export const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(t % 60).padStart(2, '0')}`
}

interface Props {
  file: File
  scene: ClipScene
  seconds: number
  sound: Sound | null
  peak: number
  clipKey: string
  onTrim: (next: { start: number; end: number }) => void
  onCannotPlay: (detail: string) => void
  children?: React.ReactNode
  /** Told the playhead, in seconds of the recording. */
  onTime: (t: number) => void
}

export default function ClipStage({ file, scene, seconds, sound, peak, clipKey, onTrim, onCannotPlay, onTime, children }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const latest = useRef(scene)
  // Held in a ref: the page passes a new function on every draw, and a clip that
  // restarted whenever that changed could never play.
  const tell = useRef(onTime)
  useEffect(() => { tell.current = onTime }, [onTime])
  const [src, setSrc] = useState<{ url: string; offset: number; until: number } | null>(null)
  const [direct, setDirect] = useState(true)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(scene.start)
  const [loading, setLoading] = useState(true)

  // The stretch the strip shows. It holds still while an end is dragged.
  const [view, setView] = useState(() => viewOf(scene.start, scene.end, seconds))

  const paint = useCallback(() => {
    const v = video.current, ctx = canvas.current?.getContext('2d')
    if (!v || !ctx || v.readyState < 2 || !src) return
    const t = v.currentTime + src.offset
    drawClip(ctx, { image: v, w: v.videoWidth, h: v.videoHeight }, t, W, H, latest.current)
  }, [src])

  useEffect(() => { latest.current = scene; paint() }, [scene, paint])

  // The browser plays the file itself when it can. When it can't, it gets a
  // short rewrapped copy around the clip.
  useEffect(() => {
    if (!direct) return
    const url = URL.createObjectURL(file)
    setSrc({ url, offset: 0, until: Infinity })
    return () => URL.revokeObjectURL(url)
  }, [file, direct])

  const from = Math.max(0, scene.start - 20), to = Math.min(seconds, scene.end + 20)
  useEffect(() => {
    if (direct) return
    let gone = false, url = ''
    setLoading(true)
    playableCopy(file, from, to).then(({ blob, offset }) => {
      if (gone) return
      url = URL.createObjectURL(blob)
      setSrc({ url, offset, until: to })
    }).catch(e => { if (!gone) { setLoading(false); onCannotPlay(e instanceof Error ? e.message : String(e)) } })
    return () => { gone = true; if (url) URL.revokeObjectURL(url) }
    // One copy per clip: dragging an end by a second doesn't need another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [direct, file, clipKey])

  const seek = useCallback((t: number) => {
    const v = video.current
    if (!v || !src) return
    v.currentTime = Math.max(0, t - src.offset)
    setTime(t); tell.current(t)
  }, [src])

  // A new clip starts at its beginning, stopped.
  const startAt = useRef(scene.start)
  useEffect(() => { startAt.current = scene.start }, [scene.start])
  useEffect(() => {
    const v = video.current
    if (!v || !src) return
    v.pause()
    setPlaying(false)
    setView(viewOf(latest.current.start, latest.current.end, seconds))
    seek(startAt.current)
  }, [clipKey, src, seek, seconds])

  useEffect(() => {
    if (!playing) return
    let raf = 0, told = 0
    const tick = () => {
      const v = video.current
      if (!v || !src) return
      const t = v.currentTime + src.offset
      if (t >= latest.current.end || v.ended) { v.currentTime = Math.max(0, latest.current.start - src.offset) }
      paint(); setTime(t)
      // The rest of the page only needs to know a few times a second.
      if (Math.abs(t - told) > 0.25) { told = t; tell.current(t) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, paint, src])

  const toggle = async () => {
    const v = video.current
    if (!v || !src) return
    if (playing) { v.pause(); setPlaying(false); return }
    const t = v.currentTime + src.offset
    if (t < scene.start - 0.2 || t > scene.end - 0.15) v.currentTime = Math.max(0, scene.start - src.offset)
    try { await v.play(); setPlaying(true) } catch { setPlaying(false) }
  }

  // ── The strip ──
  const span = view.to - view.from
  const heights = useMemo(() => (sound ? bars(sound, view.from, view.to, 88) : []), [sound, view])
  const at = (t: number) => `${Math.min(100, Math.max(0, (t - view.from) / span * 100))}%`
  const timeAt = (x: number) => {
    const box = strip.current?.getBoundingClientRect()
    return box ? view.from + Math.min(1, Math.max(0, (x - box.left) / box.width)) * span : view.from
  }
  const drag = useRef<'start' | 'end' | 'seek' | null>(null)
  const grab = (e: React.PointerEvent, what: 'start' | 'end' | 'seek') => {
    e.preventDefault(); e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = what
    if (what === 'seek') seek(timeAt(e.clientX))
  }
  const slide = (e: React.PointerEvent) => {
    const what = drag.current
    if (!what) return
    const t = timeAt(e.clientX)
    if (what === 'seek') { seek(t); return }
    const next = trimClip(scene, what, t, seconds)
    onTrim(next); seek(what === 'start' ? next.start : Math.max(next.start, next.end - 0.05))
  }
  const drop = () => {
    if (drag.current && drag.current !== 'seek') setView(viewOf(scene.start, scene.end, seconds))
    drag.current = null
  }
  const nudge = (edge: 'start' | 'end', by: number) => {
    const next = trimClip(scene, edge, scene[edge] + by, seconds)
    onTrim(next); setView(viewOf(next.start, next.end, seconds)); seek(edge === 'start' ? next.start : Math.max(next.start, next.end - 0.05))
  }
  const keys = (e: React.KeyboardEvent, edge: 'start' | 'end') => {
    const by = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key]
    if (by) { e.preventDefault(); nudge(edge, by) }
  }

  return (
    <div className="min-w-0">
      <div className="relative mx-auto w-full max-w-[300px] overflow-hidden rounded-2xl border border-edge bg-black" style={{ aspectRatio: '9 / 16' }}>
        <canvas ref={canvas} width={W} height={H} className="h-full w-full" />
        {children}
        <button type="button" onClick={() => void toggle()} aria-label={playing ? 'Pause the clip' : 'Play the clip'}
          className="absolute bottom-3 left-3 flex h-12 w-12 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur transition-colors hover:bg-black/80">
          {playing ? <Pause size={18} strokeWidth={2.2} /> : <Play size={18} strokeWidth={2.2} className="ml-0.5" />}
        </button>
        <span className="pointer-events-none absolute bottom-5 right-3 rounded-md bg-black/65 px-2 py-1 font-mono text-[11px] text-white">
          {(Math.max(0, Math.min(scene.end, time) - scene.start)).toFixed(1)} / {(scene.end - scene.start).toFixed(1)} s
        </span>
        {loading && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white" role="status" aria-label="Loading the clip"><Loader2 size={22} className="animate-spin" /></span>}
      </div>
      <video
        ref={video} src={src?.url} playsInline preload="auto" className="hidden"
        onLoadedData={() => { setLoading(false); seek(scene.start) }}
        onSeeked={() => { setLoading(false); paint() }}
        onPause={() => setPlaying(false)}
        onError={() => { if (direct) setDirect(false); else { setLoading(false); onCannotPlay(video.current?.error?.message ?? 'unknown') } }}
      />

      <div className="mt-4">
        <div ref={strip} className="relative h-16 touch-none select-none rounded-xl bg-raised" onPointerDown={e => grab(e, 'seek')} onPointerMove={slide} onPointerUp={drop} onPointerCancel={drop}>
          <div className="pointer-events-none absolute inset-x-0 inset-y-2 flex items-center gap-px px-px" aria-hidden="true">
            {heights.map((b, i) => {
              const t = view.from + (i + 0.5) / heights.length * span, inside = t >= scene.start && t < scene.end
              return <span key={i} className={`flex-1 rounded-sm ${inside ? 'bg-amber' : 'bg-edge-lit'}`} style={{ height: `${b * 100}%` }} />
            })}
          </div>
          <div className="pointer-events-none absolute inset-y-0 rounded-md border-y-2 border-amber" style={{ left: at(scene.start), right: `calc(100% - ${at(scene.end)})` }} />
          {sound && peak > scene.start && peak < scene.end && <span className="pointer-events-none absolute -top-1 h-2 w-2 -translate-x-1/2 rounded-full bg-[#fe2c55]" style={{ left: at(peak) }} title="The loudest point" />}
          <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: at(time) }} />
          {(['start', 'end'] as const).map(edge => (
            <button key={edge} type="button" role="slider" aria-label={edge === 'start' ? 'Where the clip starts' : 'Where the clip ends'}
              aria-valuemin={0} aria-valuemax={Math.round(seconds)} aria-valuenow={Math.round(scene[edge] * 10) / 10} aria-valuetext={clock(scene[edge])}
              onPointerDown={e => grab(e, edge)} onPointerMove={slide} onPointerUp={drop} onPointerCancel={drop} onKeyDown={e => keys(e, edge)}
              className="absolute inset-y-0 z-10 flex w-11 -translate-x-1/2 cursor-ew-resize items-center justify-center" style={{ left: at(scene[edge]) }}>
              <span className="h-full w-2.5 rounded-md bg-amber" />
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between gap-1 text-xs text-ink-muted">
          {(['start', 'end'] as const).map(edge => (
            <span key={edge} className="flex items-center gap-1">
              <button type="button" onClick={() => nudge(edge, -1)} aria-label={`${edge === 'start' ? 'Start' : 'End'} one second earlier`} className="min-h-[44px] min-w-[36px] rounded-lg border border-edge hover:border-edge-lit sm:min-w-[44px]">-1s</button>
              <span className="min-w-[2.6rem] text-center sm:min-w-[3.4rem] font-mono text-ink-body">{clock(scene[edge])}</span>
              <button type="button" onClick={() => nudge(edge, 1)} aria-label={`${edge === 'start' ? 'Start' : 'End'} one second later`} className="min-h-[44px] min-w-[36px] rounded-lg border border-edge hover:border-edge-lit sm:min-w-[44px]">+1s</button>
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function viewOf(start: number, end: number, seconds: number): { from: number; to: number } {
  const pad = Math.max(8, (end - start) * 0.5)
  return { from: Math.max(0, start - pad), to: Math.min(seconds, end + pad) }
}
