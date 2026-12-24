'use client'
// The AI Video Editor (lib/video-edit.ts): Pro and Agency include some AI edits,
// and the add-on and top-ups sell more. Gemini suggests the cuts and
// captions; everything after that (turning cuts on or off, editing captions,
// the export) runs in this browser and costs nothing.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, Scissors, Sparkles, Download, Send, RotateCcw, Play, Square } from 'lucide-react'
import { uploadMediaFile } from '@/lib/media-upload'
import { track } from '@/lib/analytics'
import { finishVideo } from '@/lib/video/finish'
import {
  VIDEO_EDIT_MAX_BYTES, VIDEO_EDIT_MAX_SECONDS, VIDEO_EDIT_TYPES,
  captionAt, keepFromCuts, keptDuration, refillDay, type Caption, type EditPlan, type Segment,
} from '@/lib/video-edit'

type Status = {
  allowed: boolean
  subscribed: boolean
  planEdits: number
  planLeft: number
  planRefills: string
  monthLeft: number
  packLeft: number
  periodEnd: string | null
  offer: { pro: { edits: number; price: string }; monthly: { edits: number; price: string }; pack: { edits: number; price: string } }
  error?: string
}

/** The video's own shape, no bigger than 1080 by 1920 (or 1920 by 1080). Encoders need even numbers. */
function finishedSize(v: HTMLVideoElement): { w: number; h: number } {
  const vw = v.videoWidth || 1080, vh = v.videoHeight || 1920
  const scale = Math.min(1, 1080 / Math.min(vw, vh), 1920 / Math.max(vw, vh))
  return { w: Math.round(vw * scale / 2) * 2, h: Math.round(vh * scale / 2) * 2 }
}

type Stage = 'pick' | 'ready' | 'analyzing' | 'review' | 'exporting' | 'done'

const fmt = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`

function pickMime(): { mime: string; mp4: boolean } | null {
  if (typeof MediaRecorder === 'undefined') return null
  for (const m of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4']) {
    if (MediaRecorder.isTypeSupported(m)) return { mime: m, mp4: true }
  }
  for (const m of ['video/webm;codecs=vp9,opus', 'video/webm']) {
    if (MediaRecorder.isTypeSupported(m)) return { mime: m, mp4: false }
  }
  return null
}

function storagePath(publicUrl: string): string | null {
  const marker = '/object/public/media/'
  const at = publicUrl.indexOf(marker)
  return at < 0 ? null : decodeURIComponent(publicUrl.slice(at + marker.length).split('?')[0])
}

export default function AiVideoEditor() {
  const router = useRouter()
  const [status, setStatus] = useState<Status | null>(null)
  const [statusError, setStatusError] = useState('')
  const [justPaid, setJustPaid] = useState(false)
  const [busy, setBusy] = useState('')

  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState('')
  const [duration, setDuration] = useState(0)
  const [stage, setStage] = useState<Stage>('pick')
  const [error, setError] = useState('')

  const [plan, setPlan] = useState<EditPlan | null>(null)
  const [cutsOn, setCutsOn] = useState<boolean[]>([])
  const [captions, setCaptions] = useState<Caption[]>([])
  const [postCaption, setPostCaption] = useState('')
  const [captionsOn, setCaptionsOn] = useState(true)

  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<{ blob: Blob; url: string; mp4: boolean } | null>(null)
  const [previewing, setPreviewing] = useState(false)

  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stopRef = useRef<(() => void) | null>(null)
  // A video element can be wired into Web Audio once, so the graph is kept.
  const audioRef = useRef<{ ctx: AudioContext; dest: MediaStreamAudioDestinationNode } | null>(null)

  const loadStatus = useCallback(async () => {
    setStatusError('')
    try {
      const res = await fetch('/api/video-edit')
      const data = await res.json()
      if (!res.ok && !data.offer) throw new Error(data.error || 'Could not read your AI edits.')
      setStatus(data)
      if (data.error) setStatusError(data.error)
    } catch (e) {
      setStatusError(e instanceof Error ? e.message : 'Could not read your AI edits.')
    }
  }, [])

  useEffect(() => {
    void loadStatus()
    const back = new URLSearchParams(window.location.search).get('editor')
    if (back === 'subscribed' || back === 'topup') setJustPaid(true)
  }, [loadStatus])

  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url) }, [result])

  const keep: Segment[] = useMemo(() => {
    if (!plan) return duration > 0 ? [{ start: 0, end: duration }] : []
    const active = plan.cuts.filter((_, i) => cutsOn[i])
    const k = keepFromCuts(active, duration)
    return k.length ? k : [{ start: 0, end: duration }]
  }, [plan, cutsOn, duration])

  async function checkout(kind: 'monthly' | 'pack' | 'manage') {
    setBusy(kind)
    if (kind !== 'manage') track('video_editor_checkout', { kind })
    try {
      const res = await fetch('/api/video-edit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind }) })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error || 'Could not open checkout.')
      window.location.href = data.url
    } catch (e) {
      setStatusError(e instanceof Error ? e.message : 'Could not open checkout.')
      setBusy('')
    }
  }

  function choose(f: File | undefined) {
    setError('')
    if (!f) return
    if (!VIDEO_EDIT_TYPES.includes(f.type)) { setError('Use an MP4 or MOV video.'); return }
    if (f.size > VIDEO_EDIT_MAX_BYTES) { setError('That video is over 50 MB. Trim or compress it first.'); return }
    const u = URL.createObjectURL(f)
    const probe = document.createElement('video')
    probe.preload = 'metadata'
    probe.onerror = () => { setError('This browser could not open that video. Try saving it as an MP4.'); URL.revokeObjectURL(u) }
    probe.onloadedmetadata = () => {
      if (probe.duration > VIDEO_EDIT_MAX_SECONDS + 1) {
        setError(`AI edits take videos up to ${VIDEO_EDIT_MAX_SECONDS / 60} minutes (yours: ${fmt(probe.duration)}).`)
        URL.revokeObjectURL(u)
        return
      }
      setFile(f); setUrl(u); setDuration(probe.duration)
      setPlan(null); setResult(null); setStage('ready')
    }
    probe.src = u
  }

  async function analyze() {
    if (!file) return
    setError(''); setStage('analyzing')
    track('ai_video_edit_started', { seconds: Math.round(duration) })
    const up = await uploadMediaFile(file)
    if (!up.ok) { setError(up.error); setStage('ready'); return }
    const path = storagePath(up.url)
    if (!path) { setError('Upload failed. Try again.'); setStage('ready'); return }
    try {
      const res = await fetch('/api/video-edit/analyze', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, duration, type: file.type }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.plan) {
        setError(data.error || 'The AI could not edit this video. Your edit was not used.')
        setStage('ready')
        if (data.needsAddon) void loadStatus()
        return
      }
      const p = data.plan as EditPlan
      setPlan(p); setCutsOn(p.cuts.map(() => true)); setCaptions(p.captions)
      setPostCaption([p.hook, p.caption].filter(Boolean).join('\n\n'))
      setStage('review')
      track('ai_video_edit_completed', { cuts: p.cuts.length, captions: p.captions.length })
      void loadStatus()
    } catch {
      setError('Lost the connection while the AI was working. If no edit was used, try again.')
      setStage('ready')
      void loadStatus()
    }
  }

  const draw = useCallback((ctx: CanvasRenderingContext2D, frame: CanvasImageSource, at: number, w: number, h: number) => {
    ctx.drawImage(frame, 0, 0, w, h)
    if (!captionsOn) return
    const line = captionAt(captions, at)
    if (!line) return
    const size = Math.round(Math.min(w, h) * 0.06)
    ctx.font = `800 ${size}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.lineJoin = 'round'
    ctx.lineWidth = Math.max(3, size / 6)
    ctx.strokeStyle = 'rgba(0,0,0,0.9)'
    ctx.fillStyle = '#ffffff'
    const words = line.split(' ')
    const lines: string[] = []
    let cur = ''
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word
      if (ctx.measureText(next).width > w * 0.86 && cur) { lines.push(cur); cur = word } else cur = next
    }
    if (cur) lines.push(cur)
    const base = h * 0.84
    lines.forEach((l, i) => {
      const y = base - (lines.length - 1 - i) * size * 1.15
      ctx.strokeText(l, w / 2, y)
      ctx.fillText(l, w / 2, y)
    })
  }, [captions, captionsOn])

  /** Plays the kept parts in order; with a recorder, records them. */
  const run = useCallback(async (record: boolean): Promise<Blob | null> => {
    const v = videoRef.current, canvas = canvasRef.current
    if (!v || !canvas || keep.length === 0) return null
    const { w, h } = finishedSize(v)
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    let recorder: MediaRecorder | null = null
    const chunks: Blob[] = []
    let finished: Promise<Blob> | null = null
    const fmtPick = pickMime()
    if (record) {
      if (!fmtPick) throw new Error('This browser cannot record video. Try Chrome or Edge.')
      const stream = canvas.captureStream(30)
      try {
        if (!audioRef.current) {
          const actx = new AudioContext()
          const dest = actx.createMediaStreamDestination()
          const src = actx.createMediaElementSource(v)
          src.connect(dest)
          src.connect(actx.destination)
          audioRef.current = { ctx: actx, dest }
        }
        if (audioRef.current.ctx.state === 'suspended') await audioRef.current.ctx.resume()
        audioRef.current.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t))
      } catch (e) { console.warn('[ai-editor] audio capture failed, exporting video only', e) }
      recorder = new MediaRecorder(stream, { mimeType: fmtPick.mime, videoBitsPerSecond: 6_000_000 })
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      finished = new Promise((resolve, reject) => {
        recorder!.onstop = () => resolve(new Blob(chunks, { type: fmtPick.mp4 ? 'video/mp4' : 'video/webm' }))
        recorder!.onerror = () => reject(new Error('Recording failed partway through.'))
      })
    }

    const seek = (t: number) => new Promise<void>(resolve => {
      const done = () => { v.removeEventListener('seeked', done); resolve() }
      v.addEventListener('seeked', done)
      v.currentTime = t
      setTimeout(done, 3000)
    })

    const total = keptDuration(keep)
    let stopped = false
    stopRef.current = () => { stopped = true }
    let doneBefore = 0
    for (let i = 0; i < keep.length && !stopped; i++) {
      const seg = keep[i]
      if (recorder?.state === 'recording') recorder.pause()
      await seek(seg.start)
      draw(ctx, v, v.currentTime, w, h)
      if (recorder) recorder.state === 'inactive' ? recorder.start(100) : recorder.resume()
      await v.play()
      await new Promise<void>(resolve => {
        const tick = () => {
          draw(ctx, v, v.currentTime, w, h)
          setProgress(Math.min(1, (doneBefore + Math.max(0, v.currentTime - seg.start)) / total))
          if (stopped || v.currentTime >= seg.end || v.ended) { v.pause(); resolve(); return }
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      doneBefore += seg.end - seg.start
    }
    stopRef.current = null
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    return finished ? await finished : null
  }, [keep, draw])

  async function preview() {
    if (previewing) { stopRef.current?.(); setPreviewing(false); return }
    setPreviewing(true)
    try { await run(false) } finally { setPreviewing(false); setProgress(0) }
  }

  async function exportVideo() {
    setError(''); setStage('exporting'); setProgress(0)
    try {
      const v = videoRef.current
      if (!v || !file) throw new Error('Choose a video first.')
      const { w, h } = finishedSize(v)
      // A still of the video stands in while the file is made.
      const still = canvasRef.current
      if (still) {
        still.width = w; still.height = h
        const sctx = still.getContext('2d')
        if (sctx) draw(sctx, v, v.currentTime, w, h)
      }
      const blob = await finishVideo({
        file, segments: keep, width: w, height: h, volume: 1, mustFit: true,
        draw: (ctx, src, at) => draw(ctx, src.image, at, w, h),
        onProgress: setProgress,
      }, 'ai_editor', async () => {
        const recorded = await run(true)
        if (!recorded) throw new Error('The export came out empty. Try again.')
        return recorded
      })
      if (!blob || blob.size === 0) throw new Error('The export came out empty. Try again.')
      const mp4 = blob.type === 'video/mp4'
      setResult({ blob, url: URL.createObjectURL(blob), mp4 })
      setStage('done')
      track('ai_video_edit_exported', { seconds: Math.round(keptDuration(keep)), mp4 })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.')
      setStage('review')
    }
  }

  async function postIt() {
    if (!result) return
    setBusy('post'); setError('')
    const up = await uploadMediaFile(new File([result.blob], 'ai-edit.mp4', { type: 'video/mp4' }))
    if (!up.ok) { setError(up.error); setBusy(''); return }
    const q = new URLSearchParams({ media: up.url, ...(postCaption.trim() && { content: postCaption.trim() }) })
    router.push(`/compose?${q.toString()}`)
  }

  function reset() {
    setFile(null); setUrl(''); setDuration(0); setPlan(null); setResult(null); setStage('pick'); setError('')
  }

  const canEdit = !!status?.allowed
  const left = status ? status.planLeft + status.monthLeft + status.packLeft : 0
  const fromPlan = !!status && status.planEdits > 0
  const where = status ? [
    fromPlan && `${status.planLeft} from your plan, refills ${refillDay(status.planRefills, true)}`,
    status.subscribed && `${status.monthLeft} from the add-on${status.periodEnd ? `, refills ${refillDay(status.periodEnd)}` : ''}`,
    status.packLeft > 0 && `${status.packLeft} from top-ups`,
  ].filter(Boolean).join(' · ') : ''

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" /> AI Video Editor
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Upload a video up to {VIDEO_EDIT_MAX_SECONDS / 60} minutes. The AI cuts the dead air and slow parts, writes the captions, and suggests a post caption. You check every cut, then export and schedule it.
          </p>
        </div>

        {/* Where the creator stands */}
        <div className="rounded-2xl border border-gray-800 bg-gray-900 p-4">
          {!status && !statusError && <p className="text-sm text-gray-400 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Checking your AI edits…</p>}
          {statusError && <p role="alert" className="text-sm text-red-400">{statusError}</p>}
          {justPaid && !canEdit && (
            <p className="text-sm text-amber-300 mb-3">
              Thanks! Stripe can take up to a minute to confirm a payment. <button onClick={() => void loadStatus()} className="underline font-semibold">Check again</button>
            </p>
          )}
          {status && (fromPlan || status.subscribed || status.packLeft > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-gray-200">
                <strong className="text-white">{left}</strong> AI edit{left === 1 ? '' : 's'} left
                <span className="block text-xs text-gray-400 mt-0.5">{where}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => checkout('pack')} disabled={!!busy} className="min-h-[44px] px-3 rounded-lg border border-gray-700 text-xs font-semibold text-gray-200 hover:border-amber-500/50 disabled:opacity-60">
                  {busy === 'pack' ? 'Opening…' : `Top up ${status.offer.pack.edits} for ${status.offer.pack.price}`}
                </button>
                {status.subscribed
                  ? <button onClick={() => checkout('manage')} disabled={!!busy} className="min-h-[44px] px-3 rounded-lg border border-gray-700 text-xs font-semibold text-gray-400 hover:text-gray-200 disabled:opacity-60">{busy === 'manage' ? 'Opening…' : 'Manage or cancel'}</button>
                  : <button onClick={() => checkout('monthly')} disabled={!!busy} className="min-h-[44px] px-3 rounded-lg bg-amber-500 text-gray-950 text-xs font-bold hover:opacity-90 disabled:opacity-60">{busy === 'monthly' ? 'Opening…' : `${status.offer.monthly.edits} ${fromPlan ? 'more ' : ''}a month for ${status.offer.monthly.price}`}</button>}
              </div>
            </div>
          )}
          {status && !fromPlan && !status.subscribed && status.packLeft === 0 && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
                <p className="text-sm font-bold text-white">AI Video Editor</p>
                <p className="text-2xl font-extrabold text-amber-400 mt-1">{status.offer.monthly.price}<span className="text-sm text-gray-400 font-semibold">/month</span></p>
                <p className="text-xs text-gray-400 mt-1">{status.offer.monthly.edits} AI edits a month, on any plan. Cancel anytime.</p>
                <button onClick={() => checkout('monthly')} disabled={!!busy} className="mt-3 w-full min-h-[44px] rounded-xl bg-amber-500 text-gray-950 text-sm font-bold hover:opacity-90 disabled:opacity-60">
                  {busy === 'monthly' ? 'Opening checkout…' : 'Add the AI Video Editor'}
                </button>
              </div>
              <div className="rounded-xl border border-gray-800 p-4">
                <p className="text-sm font-bold text-white">Just a few edits</p>
                <p className="text-2xl font-extrabold text-white mt-1">{status.offer.pack.price}<span className="text-sm text-gray-400 font-semibold"> once</span></p>
                <p className="text-xs text-gray-400 mt-1">{status.offer.pack.edits} AI edits. They never expire.</p>
                <button onClick={() => checkout('pack')} disabled={!!busy} className="mt-3 w-full min-h-[44px] rounded-xl border border-gray-700 text-sm font-bold text-gray-200 hover:border-amber-500/50 disabled:opacity-60">
                  {busy === 'pack' ? 'Opening checkout…' : `Buy ${status.offer.pack.edits} edits`}
                </button>
              </div>
              <p className="sm:col-span-2 text-xs text-gray-400">
                {status.offer.pro.edits} AI edits a month also come with Pro, {status.offer.pro.price} a month, along with everything else in it.
                <Link href="/pricing" className="flex w-fit min-h-[44px] items-center font-bold text-amber-400 underline underline-offset-4">See Pro</Link>
              </p>
              <p className="sm:col-span-2 text-xs text-gray-500">An edit is one AI pass over a video. Changing its cuts and captions, previewing and exporting are free.</p>
            </div>
          )}
        </div>

        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

        {stage === 'pick' && (
          <label className="block rounded-2xl border-2 border-dashed border-gray-700 hover:border-amber-500/50 p-10 text-center cursor-pointer">
            <input type="file" accept="video/mp4,video/quicktime" className="hidden" onClick={e => e.stopPropagation()} onChange={e => choose(e.target.files?.[0])} />
            <Scissors className="w-8 h-8 text-amber-400 mx-auto" />
            <p className="text-sm font-bold text-white mt-3">Choose a video</p>
            <p className="text-xs text-gray-500 mt-1">MP4 or MOV, up to {VIDEO_EDIT_MAX_SECONDS / 60} minutes and 50 MB</p>
          </label>
        )}

        {stage !== 'pick' && (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-6">
            <div className="space-y-3 min-w-0">
              <div className="relative rounded-2xl overflow-hidden bg-black">
                <video ref={videoRef} src={url} className={stage === 'done' || previewing || stage === 'exporting' ? 'hidden' : 'w-full max-h-[60vh]'} playsInline controls={stage === 'ready'} />
                <canvas ref={canvasRef} className={previewing || stage === 'exporting' ? 'w-full max-h-[60vh] object-contain' : 'hidden'} />
                {result && stage === 'done' && <video src={result.url} className="w-full max-h-[60vh]" controls playsInline />}
              </div>
              {(previewing || stage === 'exporting') && (
                <div className="h-1.5 rounded-full bg-gray-800 overflow-hidden"><div className="h-full bg-amber-500" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
              )}
              <p className="text-xs text-gray-500">{file?.name} · {fmt(duration)}{plan && <> · finished video {fmt(keptDuration(keep))}</>}</p>
              <button onClick={reset} className="text-xs text-gray-400 hover:text-gray-200 inline-flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Use a different video</button>
            </div>

            <div className="space-y-4 min-w-0">
              {stage === 'ready' && (
                <button onClick={analyze} disabled={!canEdit} className="w-full min-h-[48px] rounded-xl bg-amber-500 text-gray-950 font-bold hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2">
                  <Sparkles className="w-4 h-4" /> {canEdit ? 'Edit with AI (uses 1 edit)' : fromPlan ? 'No AI edits left. Add more above' : 'Add AI edits above to start'}
                </button>
              )}
              {stage === 'analyzing' && (
                <p className="text-sm text-gray-300 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin text-amber-400" /> Watching your video. This takes up to a minute or two.</p>
              )}

              {plan && (stage === 'review' || stage === 'exporting' || stage === 'done') && (
                <>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">Cuts ({plan.cuts.length})</p>
                    {plan.cuts.length === 0 && <p className="text-sm text-gray-400">No cuts needed. The AI thinks it is already tight.</p>}
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {plan.cuts.map((c, i) => (
                        <label key={i} className="flex items-center gap-3 rounded-lg border border-gray-800 px-3 py-2 text-sm cursor-pointer">
                          <input type="checkbox" checked={cutsOn[i] ?? false} disabled={stage !== 'review'} onChange={e => setCutsOn(prev => prev.map((v, j) => (j === i ? e.target.checked : v)))} className="accent-amber-500 w-4 h-4" />
                          <span className="font-mono text-xs text-gray-400 shrink-0">{fmt(c.start)}–{fmt(c.end)}</span>
                          <span className="text-gray-200 truncate">{c.reason || 'Cut'}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold uppercase tracking-widest text-gray-500">Captions ({captions.length})</p>
                      <label className="text-xs text-gray-400 flex items-center gap-1.5"><input type="checkbox" checked={captionsOn} onChange={e => setCaptionsOn(e.target.checked)} className="accent-amber-500" disabled={stage !== 'review'} /> Burn in</label>
                    </div>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {captions.map((c, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <span className="font-mono text-xs text-gray-500 shrink-0 w-10">{fmt(c.start)}</span>
                          <input value={c.text} disabled={stage !== 'review'} onChange={e => setCaptions(prev => prev.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} className="flex-1 min-w-0 bg-gray-900 border border-gray-800 rounded-lg px-2.5 py-1.5 text-sm text-gray-100" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2">Post caption</p>
                    <textarea value={postCaption} onChange={e => setPostCaption(e.target.value)} rows={4} className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-sm text-gray-100" />
                  </div>

                  {stage === 'review' && (
                    <div className="flex flex-wrap gap-2">
                      <button onClick={preview} className="min-h-[44px] px-4 rounded-xl border border-gray-700 text-sm font-semibold text-gray-200 inline-flex items-center gap-2">
                        {previewing ? <><Square className="w-4 h-4" /> Stop</> : <><Play className="w-4 h-4" /> Preview the edit</>}
                      </button>
                      <button onClick={exportVideo} disabled={previewing} className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-gray-950 text-sm font-bold disabled:opacity-50 inline-flex items-center gap-2">
                        <Download className="w-4 h-4" /> Export ({fmt(keptDuration(keep))})
                      </button>
                    </div>
                  )}
                  {stage === 'exporting' && <p className="text-sm text-gray-300 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin text-amber-400" /> Making your video in this browser. Keep this page open until it finishes.</p>}

                  {stage === 'done' && result && (
                    <div className="flex flex-wrap gap-2">
                      <a href={result.url} download={result.mp4 ? 'ai-edit.mp4' : 'ai-edit.webm'} className="min-h-[44px] px-4 rounded-xl border border-gray-700 text-sm font-semibold text-gray-200 inline-flex items-center gap-2"><Download className="w-4 h-4" /> Download</a>
                      {result.mp4 && result.blob.size <= VIDEO_EDIT_MAX_BYTES
                        ? <button onClick={postIt} disabled={!!busy} className="min-h-[44px] px-4 rounded-xl bg-amber-500 text-gray-950 text-sm font-bold disabled:opacity-60 inline-flex items-center gap-2"><Send className="w-4 h-4" /> {busy === 'post' ? 'Uploading…' : 'Schedule it'}</button>
                        : <p className="text-xs text-gray-400 self-center">{result.mp4 ? 'Over 50 MB, so download it and upload a smaller copy.' : 'This browser exports WebM, which the platforms refuse. Download it, or export again in Chrome or Edge to schedule it.'}</p>}
                      <button onClick={() => { setStage('review'); setResult(null) }} className="min-h-[44px] px-4 text-sm text-gray-400 hover:text-gray-200">Back to the edit</button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
