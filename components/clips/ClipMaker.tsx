'use client'
// Open a long recording, get its best moments, and turn them into tall clips
// with captions. The whole of it runs in the person's browser: the recording is
// never uploaded, there is no watermark, and it costs us nothing, so it is free
// on every plan, with an account (/tools/clip-maker is behind ToolGate since
// Dec 23, 2026). TikTok bans an app's name or logo on videos shared there, so
// never add a "made with" mark. Only AI picks cost.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Captions, Check, Download, Film, ImagePlus, Loader2, Plus, RotateCcw, Scissors, Trash2, Type, Upload, X } from 'lucide-react'
import { track } from '@/lib/analytics'
import { CLIP_LENGTHS, REASON_TEXT, WHOLE_CLIP_S, WHOLE_ID, findMoments, firstMoment, ownMoment, type Moment, type Sound } from '@/lib/clips/moments'
import { RECORDING_TYPES, openRecording, pictures, readRecording, type Recording } from '@/lib/clips/recording'
import { CAPTION_COLORS, CAPTION_STYLES, retext, toLines, type Line } from '@/lib/clips/captions'
import { DEFAULT_LOOK, LAYOUTS, drawClip, readLook, type ClipLook, type ClipScene } from '@/lib/clips/look'
import { Listener, SPEECH_MODELS, SPOKEN, type SpeechModel } from '@/lib/clips/listen'
import { START_FROM_CLIP, saveHandoff, saveHandoffs, type ClipHandoff } from '@/lib/clips/handoff'
import { CAUGHT_KEY, LIVE_REASONS, marksInRecording, readCaught } from '@/lib/clips/live'
import type { Pick } from '@/lib/clips/picks'
import { RenderStopped } from '@/lib/video/render'
import { download, finishVideo } from '@/lib/video/finish'
import { isVertical, type ImageOverlay } from '@/lib/video/scene'
import ImagesPanel from '@/components/video/ImagesPanel'
import OverlayHandles from '@/components/video/OverlayHandles'
import AiPicks from './AiPicks'
import CamBox from './CamBox'
import NoFileHelp from './NoFileHelp'
import ClipStage, { clock } from './ClipStage'

interface Edit { start?: number; end?: number; title?: string; lines?: Line[]; caption?: string; hashtags?: string[]; why?: string; ai?: number }
type Tab = 'layout' | 'captions' | 'title' | 'logo'

const LOOK_KEY = 'sm_clip_look'
const TABS: { id: Tab; name: string; icon: typeof Film }[] = [
  { id: 'layout', name: 'Layout', icon: Film }, { id: 'captions', name: 'Captions', icon: Captions },
  { id: 'title', name: 'Title', icon: Type }, { id: 'logo', name: 'Logo', icon: ImagePlus },
]
const chip = (on: boolean) => `min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${on ? 'border-amber bg-amber text-void' : 'border-edge bg-raised text-ink-body hover:border-edge-lit'}`
const field = 'min-h-[44px] w-full rounded-xl border border-edge bg-void px-3 text-base text-ink-high outline-none focus:border-edge-lit sm:text-sm'
const errorText = (e: unknown, or: string) => (e instanceof Error && e.message ? e.message : or)

export default function ClipMaker({ where }: { where: 'clips' | 'tool' }) {
  const [rec, setRec] = useState<Recording | null>(null)
  const [opening, setOpening] = useState(false)
  const [reading, setReading] = useState<number | null>(null)
  const [sound, setSound] = useState<Sound | null>(null)
  const [problem, setProblem] = useState('')
  const [dropping, setDropping] = useState(false)

  const [length, setLength] = useState<number>(30)
  const [own, setOwn] = useState<Moment[]>([])
  const [gone, setGone] = useState<string[]>([])
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const [active, setActive] = useState<string | null>(null)

  const [look, setLook] = useState<ClipLook>(DEFAULT_LOOK)
  const [images, setImages] = useState<ImageOverlay[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('layout')
  const [time, setTime] = useState(0)

  const [model, setModel] = useState<SpeechModel>('quick')
  const [language, setLanguage] = useState('en')
  const [hearing, setHearing] = useState('')
  const [captionProblem, setCaptionProblem] = useState('')

  const [work, setWork] = useState<{ n: number; of: number; share: number; what: string } | null>(null)
  const [saved, setSaved] = useState('')
  // How many of the clips just saved are waiting for Video Studio.
  const [ready, setReady] = useState(0)
  const readyCard = useRef<HTMLDivElement>(null)
  useEffect(() => { if (ready) readyCard.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [ready])
  // Moments chat reacted to while this was being recorded (Catch live).
  const [marks, setMarks] = useState<ReturnType<typeof marksInRecording>>([])

  const listener = useRef<Listener | null>(null)
  const stop = useRef<AbortController | null>(null)
  const readStop = useRef<AbortController | null>(null)
  const seekTo = useRef(0)

  useEffect(() => {
    try { setLook(readLook(localStorage.getItem(LOOK_KEY))) } catch { /* storage blocked */ }
    return () => { listener.current?.close(); stop.current?.abort(); readStop.current?.abort() }
  }, [])
  const changeLook = useCallback((next: ClipLook) => {
    setLook(next)
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(next)) } catch { /* storage blocked */ }
  }, [])

  // ── Opening and reading ──

  async function open(file: File | undefined) {
    if (!file) return
    setProblem(''); setOpening(true)
    try {
      const r = await openRecording(file)
      if (r.seconds < 3) throw new Error('That video is too short to clip.')
      setRec(r); setSound(null); setOwn([]); setGone([]); setEdits({}); setThumbs({}); setActive(null); setSaved(''); setReady(0); setMarks(chatMarks(file, r.seconds))
      track('clip_recording_opened', { where, minutes: Math.round(r.seconds / 60), mb: Math.round(file.size / 1e6), type: file.name.split('.').pop()?.slice(0, 5) ?? '' })
      if (isVertical(r.width, r.height)) setLook(l => (l.layout === 'split' ? { ...l, layout: 'fill' } : l))
      if (r.hasSound) void read(r)
      else {
        const first = firstMoment(30, r.seconds)
        setOwn([first]); setActive(first.id)
        if (first.id !== WHOLE_ID) setProblem('This recording has no sound this browser can read, so there is nothing to find moments with. Mark your own below.')
      }
    } catch (e) {
      setProblem(errorText(e, 'That file could not be opened.'))
      track('clip_recording_failed', { where, stage: 'open', detail: errorText(e, 'unknown').slice(0, 120) })
    } finally { setOpening(false) }
  }

  async function read(r: Recording) {
    readStop.current?.abort()
    const ctl = new AbortController(), began = performance.now()
    readStop.current = ctl
    setReading(0)
    try {
      const s = await readRecording(r, share => setReading(share), ctl.signal)
      setSound(s)
      const found = findMoments(s, { length })
      // A short video is a clip already, so all of it comes first.
      if (found.length && r.seconds > WHOLE_CLIP_S) setActive(found[0].id)
      else { const first = firstMoment(length, r.seconds); setOwn([first]); setActive(first.id) }
      track('clip_moments_found', { where, count: found.length, took_s: Math.round((performance.now() - began) / 1000), minutes: Math.round(s.seconds / 60) })
    } catch (e) {
      setProblem(`${errorText(e, 'The sound could not be read.')} You can still mark your own moments.`)
      const first = firstMoment(length, r.seconds)
      setOwn([first]); setActive(first.id)
      track('clip_recording_failed', { where, stage: 'read', detail: errorText(e, 'unknown').slice(0, 120) })
    } finally { setReading(null) }
  }

  // ── The moments ──

  const found = useMemo(() => (sound ? findMoments(sound, { length }) : []), [sound, length])
  const moments = useMemo(() => {
    const all = [...own, ...found].filter(m => !gone.includes(m.id))
    // AI picks, once asked for, decide the order; the rest follow by strength.
    return all.sort((a, b) => (edits[b.id]?.ai ?? -1) - (edits[a.id]?.ai ?? -1) || Number(b.id.startsWith('own')) - Number(a.id.startsWith('own')) || b.score - a.score)
  }, [own, found, gone, edits])
  const now = moments.find(m => m.id === active) ?? moments[0] ?? null

  const clipOf = useCallback((m: Moment) => {
    const e = edits[m.id] ?? {}
    return { start: e.start ?? m.start, end: e.end ?? m.end, title: e.title ?? '', lines: e.lines ?? [] }
  }, [edits])
  const change = useCallback((id: string, e: Edit) => setEdits(all => ({ ...all, [id]: { ...all[id], ...e } })), [])

  useEffect(() => {
    if (!rec) return
    const need = moments.filter(m => !thumbs[m.id])
    if (!need.length) return
    const ctl = new AbortController()
    pictures(rec.file, need.map(m => m.peak), (i, url) => setThumbs(t => ({ ...t, [need[i].id]: url })), ctl.signal)
      .catch(e => console.warn('[clips] no pictures', e))
    return () => ctl.abort()
    // Asked again when the list changes, not for every picture that arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec, moments])

  function addOwn() {
    if (!rec) return
    const m = ownMoment(seekTo.current, length, rec.seconds)
    setOwn(o => (o.some(x => x.id === m.id) ? o : [m, ...o]))
    setActive(m.id)
  }

  function addMarks() {
    if (!rec) return
    const list = marks.map(m => ({ m, moment: ownMoment(m.at, length, rec.seconds) }))
    setOwn(o => [...list.map(x => x.moment).filter((x, i, all) => all.findIndex(y => y.id === x.id) === i && !o.some(y => y.id === x.id)), ...o])
    setEdits(all => ({ ...all, ...Object.fromEntries(list.map(x => [x.moment.id, { ...all[x.moment.id], why: x.m.caught.reasons.map(r => LIVE_REASONS[r]).join(', ') }])) }))
    if (list[0]) setActive(list[0].moment.id)
    setMarks([])
  }

  // ── Captions ──

  async function caption(list: Moment[]) {
    if (!rec || hearing) return
    setCaptionProblem('')
    listener.current ??= new Listener()
    try {
      for (let i = 0; i < list.length; i++) {
        const m = list[i], c = clipOf(m), began = performance.now(), which = list.length > 1 ? ` ${i + 1} of ${list.length}` : ''
        setHearing(`Listening to clip${which}`)
        const words = await listener.current.words(rec.file, c.start, c.end, model, language, s =>
          setHearing(s.stage === 'download' ? `Getting the speech model, once (${Math.round(s.share * 100)}%)` : `Listening to clip${which}`))
        change(m.id, { lines: toLines(words) })
        track('clip_captions_made', { where, model, seconds: Math.round(c.end - c.start), took_s: Math.round((performance.now() - began) / 1000), words: words.length })
        if (!words.length && list.length === 1) setCaptionProblem('No speech was heard in this clip.')
      }
      changeLook({ ...look, captions: { ...look.captions, on: true } })
    } catch (e) {
      setCaptionProblem(errorText(e, 'The captions could not be made. Try again.'))
      track('clip_captions_failed', { where, detail: errorText(e, 'unknown').slice(0, 120) })
    } finally { setHearing('') }
  }

  // ── Making the files ──

  const sceneOf = useCallback((m: Moment): ClipScene => ({
    ...clipOf(m), look, images, font: typeof document === 'undefined' ? 'sans-serif' : getComputedStyle(document.body).fontFamily || 'sans-serif',
  }), [clipOf, look, images])

  const make = async (m: Moment, onShare: (n: number) => void, signal: AbortSignal): Promise<Blob> => {
    if (!rec) throw new Error('Open a recording first.')
    const scene = sceneOf(m)
    const sharp = Math.min(rec.width, rec.height) >= 700
    const size = sharp ? { width: 1080, height: 1920 } : { width: 720, height: 1280 }
    return finishVideo({
      file: rec.file, segments: [{ start: scene.start, end: scene.end }], ...size,
      draw: (ctx, src, t) => drawClip(ctx, src, t, size.width, size.height, scene),
      volume: rec.hasSound ? 1 : 0, mustFit: true, onProgress: onShare, signal,
    }, 'clip_maker')
  }

  const nameOf = (m: Moment, n: number) => {
    const said = (edits[m.id]?.title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
    return `${String(n).padStart(2, '0')}-${said || `clip-${clock(clipOf(m).start).replace(/:/g, '-')}`}.mp4`
  }

  const forStudio = (m: Moment, blob: Blob, n: number): Omit<ClipHandoff, 'savedAt'> => {
    const e = edits[m.id] ?? {}
    return { blob, name: nameOf(m, n), caption: e.caption || e.title || '', hashtags: e.hashtags ?? [] }
  }

  async function save(list: Moment[]) {
    if (work || !list.length) return
    const ctl = new AbortController()
    stop.current = ctl
    setProblem(''); setSaved(''); setReady(0)
    let made = 0
    const clips: Omit<ClipHandoff, 'savedAt'>[] = []
    try {
      for (let i = 0; i < list.length; i++) {
        setWork({ n: i + 1, of: list.length, share: 0, what: 'Making' })
        const blob = await make(list[i], share => setWork({ n: i + 1, of: list.length, share, what: 'Making' }), ctl.signal)
        download(blob, nameOf(list[i], i + 1))
        clips.push(forStudio(list[i], blob, i + 1))
        made++
      }
      setSaved(made === 1 ? 'Saved to your downloads.' : `Saved ${made} clips to your downloads.`)
    } catch (e) {
      if (!(e instanceof RenderStopped)) setProblem(errorText(e, 'The clip could not be made. Try again.'))
      else if (made) setSaved(`Stopped. ${made} saved.`)
    } finally {
      const kept = made ? await saveHandoffs(clips) : 0
      setWork(null)
      setReady(kept)
      if (made) track('clip_saved', { where, count: made, layout: look.layout, captions: list.some(m => (edits[m.id]?.lines?.length ?? 0) > 0) && look.captions.on, title: list.some(m => !!edits[m.id]?.title), images: images.length })
    }
  }

  async function post(m: Moment) {
    if (work) return
    const ctl = new AbortController()
    stop.current = ctl
    setProblem(''); setSaved('')
    try {
      setWork({ n: 1, of: 1, share: 0, what: 'Making' })
      const blob = await make(m, share => setWork({ n: 1, of: 1, share, what: 'Making' }), ctl.signal)
      const kept = await saveHandoff(forStudio(m, blob, 1))
      if (!kept) { download(blob, nameOf(m, 1)); throw new Error('This browser won’t let a page keep files, so the clip was saved to your downloads. Add it in Video Studio.') }
      track('clip_to_post', { where, to: 'studio', after: 'one', count: 1 })
      window.location.assign(START_FROM_CLIP)
    } catch (e) {
      if (!(e instanceof RenderStopped)) setProblem(errorText(e, 'The clip could not be made. Try again.'))
      setWork(null)
    }
  }

  function takePicks(picks: (Pick & { id: string })[]) {
    setEdits(all => {
      const next = { ...all }
      for (const p of picks) next[p.id] = { ...next[p.id], ai: p.score, why: p.why, title: next[p.id]?.title || p.title, caption: p.caption, hashtags: p.hashtags }
      return next
    })
    if (picks[0]) setActive(picks[0].id)
  }

  function startOver() {
    readStop.current?.abort(); stop.current?.abort()
    setRec(null); setSound(null); setReading(null); setProblem(''); setActive(null); setSaved(''); setReady(0)
  }

  // ── Screens ──

  if (!rec) {
    return (
      <div className="dark rounded-3xl border border-edge bg-void p-4 text-ink-body sm:p-6">
        <label
          onDragOver={e => { e.preventDefault(); setDropping(true) }} onDragLeave={() => setDropping(false)}
          onDrop={e => { e.preventDefault(); setDropping(false); void open(e.dataTransfer.files[0]) }}
          className={`flex min-h-[260px] cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-colors ${dropping ? 'border-amber bg-amber/10' : 'border-edge hover:border-edge-lit'}`}
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-raised text-amber">{opening ? <Loader2 size={24} className="animate-spin" /> : <Upload size={24} strokeWidth={1.8} />}</span>
          <span>
            <span className="block text-lg font-bold text-ink-high">{opening ? 'Opening your recording' : 'Choose a stream, podcast or long video'}</span>
            <span className="mt-1.5 block text-sm text-ink-muted">MP4, MOV, MKV, WebM or TS. It stays on your device, so a file of several GB is fine.</span>
          </span>
          <span className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-amber px-6 text-sm font-bold text-void"><Scissors size={16} /> Find my clips</span>
          <input type="file" accept={RECORDING_TYPES} disabled={opening} className="sr-only" onClick={e => { e.currentTarget.value = '' }} onChange={e => void open(e.target.files?.[0])} />
        </label>
        {problem && <p role="alert" className="mt-3 text-sm text-red-400">{problem}</p>}
        <NoFileHelp where={where} />
      </div>
    )
  }

  const clip = now ? clipOf(now) : null
  const scene = now ? sceneOf(now) : null
  const edit = now ? edits[now.id] ?? {} : {}
  const tall = isVertical(rec.width, rec.height)
  const busy = !!work
  const marker = (
    <>
      <button type="button" onClick={addOwn} disabled={busy} className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-edge text-xs font-semibold text-ink-body hover:border-edge-lit"><Plus size={14} /> Mark a moment at {clock(time)}</button>
      {rec.seconds > 60 && (
        <label className="mt-3 block text-xs text-ink-muted">Go to any point
          <input type="range" min={0} max={Math.floor(rec.seconds)} value={Math.floor(time)} disabled={busy} aria-label="Go to any point in the recording" aria-valuetext={clock(time)} className="mt-1 min-h-[32px] w-full accent-amber"
            onChange={e => { seekTo.current = Number(e.target.value); setTime(seekTo.current) }} />
        </label>
      )}
    </>
  )

  return (
    <div className="dark rounded-3xl border border-edge bg-void p-3 text-ink-body sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm"><span className="font-bold text-ink-high">{rec.file.name}</span> <span className="text-ink-muted">{clock(rec.seconds)}</span></p>
        <button type="button" onClick={startOver} disabled={busy} className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink-high disabled:opacity-50"><RotateCcw size={13} /> Another recording</button>
      </div>

      {reading !== null && (
        <div className="mt-3 rounded-2xl border border-edge bg-panel p-4" role="status">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-semibold text-ink-high">Listening for the best moments: {Math.round(reading * 100)}%</span>
            <button type="button" onClick={() => readStop.current?.abort()} className="min-h-[44px] rounded-lg border border-edge px-3 text-xs font-semibold hover:border-edge-lit">Stop and use this much</button>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-amber transition-[width]" style={{ width: `${reading * 100}%` }} /></div>
        </div>
      )}
      {marks.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-edge bg-panel px-3 py-1.5 text-sm">
          <span>{marks[0].caught.name}&apos;s chat went off {marks.length} {marks.length === 1 ? 'time' : 'times'} while this was being recorded.</span>
          <span className="flex gap-4"><button type="button" onClick={addMarks} className="min-h-[44px] font-bold text-amber">Add {marks.length === 1 ? 'it' : 'them'}</button><button type="button" onClick={() => setMarks([])} className="min-h-[44px] text-ink-muted hover:text-ink-high">No thanks</button></span>
        </div>
      )}
      {problem && <p role="alert" className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{problem}</p>}

      {now && clip && scene && (
        <div className="mt-4 grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)_300px]">
          {/* The moments */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink-high">{found.length ? `${moments.length} ${moments.length === 1 ? 'moment' : 'moments'}` : 'Your moments'}</h3>
              <label className="flex items-center gap-1.5 text-xs text-ink-muted">About
                <select value={length} onChange={e => { setLength(Number(e.target.value)); setGone([]) }} disabled={busy} className="min-h-[40px] rounded-lg border border-edge bg-raised px-2 text-ink-high" aria-label="How long clips should be">
                  {CLIP_LENGTHS.map(n => <option key={n} value={n}>{n} s</option>)}
                </select>
              </label>
            </div>
            {rec.seconds <= WHOLE_CLIP_S && <p className="mt-2 text-xs leading-relaxed text-ink-muted">This video is short enough to be one clip, so all of it is ready. Add captions, a title or your logo, then save it.</p>}
            {sound && !found.length && rec.seconds > WHOLE_CLIP_S && <p className="mt-2 text-xs leading-relaxed text-ink-muted">Nothing stands out in this recording&apos;s sound: it is about as loud all the way through. Play it and mark your own.</p>}
            <ul className="mt-3 flex gap-2 overflow-x-auto pb-2 lg:max-h-[620px] lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:pr-1">
              {moments.map(m => {
                const on = m.id === now.id, c = clipOf(m), e = edits[m.id]
                return (
                  <li key={m.id} className="w-32 shrink-0 lg:w-auto">
                    <button type="button" onClick={() => setActive(m.id)} aria-pressed={on} className={`w-full overflow-hidden rounded-xl border text-left transition-colors ${on ? 'border-amber bg-amber/10' : 'border-edge bg-panel hover:border-edge-lit'}`}>
                      <span className="relative block aspect-video bg-raised">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {thumbs[m.id] && <img src={thumbs[m.id]} alt="" className="h-full w-full object-cover" />}
                        <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] text-white">{Math.round(c.end - c.start)}s</span>
                        {e?.ai && <span className="absolute left-1 top-1 rounded bg-amber px-1.5 py-0.5 text-[10px] font-bold text-void">AI {e.ai}/10</span>}
                        {!!e?.lines?.length && <span className="absolute right-1 top-1 rounded bg-black/75 p-1 text-white" title="Has captions"><Captions size={11} /></span>}
                      </span>
                      <span className="block p-2">
                        <span className="flex items-center justify-between text-xs"><span className="font-mono text-ink-high">{clock(c.start)}</span>
                          {m.score > 0 && <span className="flex items-center gap-0.5" role="img" aria-label={`Strength ${m.score} of 99`}>{[20, 35, 50, 65].map(n => <span key={n} className={`h-2.5 w-1 rounded-sm ${m.score >= n ? 'bg-amber' : 'bg-edge-lit'}`} />)}</span>}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">{e?.why || (m.reasons.length ? m.reasons.map(r => REASON_TEXT[r]).join(', ') : m.id === WHOLE_ID ? 'The whole video' : 'Marked by you')}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <div className="mt-1 hidden lg:block">{marker}</div>
          </div>

          {/* The clip */}
          <div className="min-w-0">
            <ClipStage
              file={rec.file} scene={scene} seconds={rec.seconds} sound={sound} peak={now.peak} clipKey={now.id}
              onTrim={next => change(now.id, next)} onTime={t => { seekTo.current = t; setTime(t) }}
              onCannotPlay={detail => { setProblem('This browser can’t play that video here, but it can still make the clips.'); track('clip_recording_failed', { where, stage: 'play', detail: detail.slice(0, 120) }) }}
            >
              <OverlayHandles images={images} onChange={setImages} selected={picked} onSelect={setPicked} time={time - clip.start} />
            </ClipStage>
            <div className="mt-4 space-y-2">
              {work ? (
                <div className="rounded-2xl border border-edge bg-panel p-3" role="status">
                  <div className="flex items-center justify-between gap-3 text-sm"><span className="font-semibold text-ink-high">{work.what} {work.of > 1 ? `clip ${work.n} of ${work.of}` : 'your clip'}: {Math.round(work.share * 100)}%</span>
                    <button type="button" onClick={() => stop.current?.abort()} className="min-h-[44px] rounded-lg border border-edge px-3 text-xs font-semibold">Stop</button></div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-amber" style={{ width: `${work.share * 100}%` }} /></div>
                </div>
              ) : (
                <>
                  <button type="button" onClick={() => void post(now)} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber px-4 text-sm font-bold text-void hover:opacity-90">Post to TikTok or Shorts <ArrowRight size={16} /></button>
                  <div className={moments.length > 1 ? 'grid grid-cols-2 gap-2' : 'grid'}>
                    <button type="button" onClick={() => void save([now])} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-edge bg-raised px-2 text-xs font-bold text-ink-high hover:border-edge-lit sm:text-sm"><Download size={15} /> Save this clip</button>
                    {moments.length > 1 && <button type="button" onClick={() => void save(moments)} className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-edge bg-raised px-2 text-xs font-bold text-ink-high hover:border-edge-lit sm:text-sm">Save all {moments.length}</button>}
                  </div>
                </>
              )}
              {saved && <p role="status" className="flex items-center gap-1.5 text-xs text-jade"><Check size={14} /> {saved}</p>}
              {saved && ready > 0 && !work && (
                <div ref={readyCard} className="rounded-2xl border border-amber/40 bg-amber/10 p-3">
                  <p className="text-sm font-bold text-ink-high">{ready === 1 ? 'Now put it on TikTok or Shorts' : `Now put your ${ready} clips on TikTok or Shorts`}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-body">{ready === 1 ? 'It opens in Video Studio, ready to post now or schedule.' : 'They open in Video Studio one at a time. Post each one now, or schedule them a day apart.'}</p>
                  <a href={START_FROM_CLIP} onClick={() => track('clip_to_post', { where, to: 'studio', after: 'saved', count: ready })} className="mt-2.5 flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-amber px-4 text-sm font-bold text-void hover:opacity-90">{ready === 1 ? 'Open it in Video Studio' : 'Start with the first one'} <ArrowRight size={16} /></a>
                </div>
              )}
              {moments.length > 1 && <button type="button" disabled={busy} onClick={() => { if (now.id.startsWith('own')) setOwn(o => o.filter(x => x.id !== now.id)); else setGone(g => [...g, now.id]); setActive(null) }} className="inline-flex min-h-[44px] items-center gap-1.5 text-xs text-ink-muted hover:text-ink-high disabled:opacity-40"><Trash2 size={13} /> Leave this one out</button>}
            </div>
          </div>

          {/* How it looks */}
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-4 gap-1 rounded-2xl border border-edge bg-panel p-1" role="tablist" aria-label="Edit your clips">
              {TABS.map(({ id, name, icon: Icon }) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold ${tab === id ? 'bg-amber text-void' : 'text-ink-muted hover:text-ink-high'}`}><Icon size={15} />{name}</button>
              ))}
            </div>

            {tab === 'layout' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {LAYOUTS.filter(l => !(tall && l.id === 'split')).map(l => (
                    <button key={l.id} type="button" aria-pressed={look.layout === l.id} onClick={() => changeLook({ ...look, layout: l.id })} className={`${chip(look.layout === l.id)} py-2 text-left`}>{l.name}<span className={`block text-[10px] font-normal ${look.layout === l.id ? 'text-void/80' : 'text-ink-faint'}`}>{l.note}</span></button>
                  ))}
                </div>
                {['fill', 'punch', 'split'].includes(look.layout) && !tall && (
                  <label className="flex items-center gap-3 text-xs text-ink-muted">Left<input type="range" min={0} max={100} value={Math.round(look.focusX * 100)} onChange={e => changeLook({ ...look, focusX: Number(e.target.value) / 100 })} aria-label="Which part of the picture stays" className="min-w-0 flex-1 accent-amber" />Right</label>
                )}
                {look.layout === 'split' && <CamBox still={thumbs[now.id] ?? null} ratio={rec.width / rec.height} cam={look.cam} onChange={cam => changeLook({ ...look, cam })} />}
                <p className="text-xs text-ink-faint">The layout, captions and logo apply to every clip.</p>
              </div>
            )}

            {tab === 'captions' && (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-ink-muted">Word by word captions, made on your device. The first time downloads a speech model ({SPEECH_MODELS.find(m => m.id === model)?.mb} MB); after that it is kept.</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-semibold text-ink-body">Spoken
                    <select value={language} disabled={!!hearing} onChange={e => { setLanguage(e.target.value); if (e.target.value !== 'en') setModel('careful') }} className={`${field} mt-1`}>{SPOKEN.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
                  </label>
                  <label className="text-xs font-semibold text-ink-body">Captions
                    <select value={model} disabled={!!hearing} onChange={e => setModel(e.target.value as SpeechModel)} className={`${field} mt-1`}>{SPEECH_MODELS.map(m => <option key={m.id} value={m.id}>{m.name} ({m.mb} MB)</option>)}</select>
                  </label>
                </div>
                <button type="button" onClick={() => void caption([now])} disabled={!!hearing || busy || !rec.hasSound} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber px-4 text-sm font-bold text-void disabled:opacity-60">{hearing ? <><Loader2 size={15} className="animate-spin" /> {hearing}</> : <><Captions size={16} /> {clip.lines.length ? 'Caption it again' : 'Caption this clip'}</>}</button>
                {moments.length > 1 && !hearing && <button type="button" onClick={() => void caption(moments.filter(m => !edits[m.id]?.lines?.length))} disabled={busy || !rec.hasSound || moments.every(m => edits[m.id]?.lines?.length)} className="min-h-[44px] w-full rounded-xl border border-edge text-xs font-semibold text-ink-body hover:border-edge-lit disabled:opacity-50">Caption every clip</button>}
                {!rec.hasSound && <p className="text-xs text-ink-muted">This recording has no sound to caption.</p>}
                {captionProblem && <p role="alert" className="text-xs text-red-400">{captionProblem}</p>}
                {clip.lines.length > 0 && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      {CAPTION_STYLES.map(s => <button key={s.id} type="button" aria-pressed={look.captions.style === s.id} onClick={() => changeLook({ ...look, captions: { ...look.captions, style: s.id } })} className={chip(look.captions.style === s.id)}>{s.name}</button>)}
                      <button type="button" aria-pressed={!look.captions.on} onClick={() => changeLook({ ...look, captions: { ...look.captions, on: !look.captions.on } })} className={chip(!look.captions.on)}>Hide</button>
                    </div>
                    <div className="flex items-center gap-1">{CAPTION_COLORS.map(c => <button key={c} type="button" onClick={() => changeLook({ ...look, captions: { ...look.captions, color: c } })} aria-label={`Color ${c}`} aria-pressed={look.captions.color === c} className="flex h-11 w-11 items-center justify-center"><span className={`h-7 w-7 rounded-full border-2 ${look.captions.color === c ? 'border-white' : 'border-edge'}`} style={{ background: c }} /></button>)}</div>
                    <label className="flex items-center gap-3 text-xs text-ink-muted">Height<input type="range" min={15} max={85} value={Math.round(look.captions.y * 100)} onChange={e => changeLook({ ...look, captions: { ...look.captions, y: Number(e.target.value) / 100 } })} aria-label="Where captions sit" className="min-w-0 flex-1 accent-amber" /></label>
                    <label className="flex items-center gap-3 text-xs text-ink-muted">Size<input type="range" min={28} max={80} value={look.captions.size} onChange={e => changeLook({ ...look, captions: { ...look.captions, size: Number(e.target.value) } })} aria-label="Caption size" className="min-w-0 flex-1 accent-amber" /></label>
                    <div>
                      <p className="text-xs font-semibold text-ink-body">Fix a word</p>
                      <ul className="mt-1.5 max-h-60 space-y-1.5 overflow-y-auto pr-1">
                        {clip.lines.map(l => <CaptionLine key={`${l.id} ${l.words.map(w => w.text).join(' ')}`} line={l} onChange={text => change(now.id, { lines: clip.lines.map(x => (x.id === l.id ? retext(x, text) : x)).filter(x => x.words.length) })} />)}
                      </ul>
                    </div>
                  </>
                )}
              </div>
            )}

            {tab === 'title' && (
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-ink-body">Title on this clip
                  <textarea value={clip.title} onChange={e => change(now.id, { title: e.target.value })} rows={2} maxLength={90} placeholder="Wait for the dragon" className={`${field} mt-1 py-2.5`} />
                </label>
                <div className="flex flex-wrap gap-2">
                  {[['White', '#FFFFFF'], ['Yellow', '#FFD60A'], ['Black', '#000000']].map(([n, c]) => <button key={c} type="button" aria-pressed={look.titleColor === c} onClick={() => changeLook({ ...look, titleColor: c })} className={chip(look.titleColor === c)}>{n}</button>)}
                  <button type="button" aria-pressed={look.titleBox} onClick={() => changeLook({ ...look, titleBox: !look.titleBox })} className={chip(look.titleBox)}>Dark box</button>
                  <button type="button" aria-pressed={look.titleFor > 0} onClick={() => changeLook({ ...look, titleFor: look.titleFor ? 0 : 3 })} className={chip(look.titleFor > 0)}>First 3 seconds only</button>
                </div>
                {(edit.caption || edit.hashtags?.length) && (
                  <label className="block text-xs font-semibold text-ink-body">Caption for the post
                    <textarea value={edit.caption ?? ''} onChange={e => change(now.id, { caption: e.target.value })} rows={3} className={`${field} mt-1 py-2.5`} />
                    {!!edit.hashtags?.length && <span className="mt-1 block font-normal text-ink-muted">{edit.hashtags.map(h => `#${h}`).join(' ')}</span>}
                  </label>
                )}
              </div>
            )}

            {tab === 'logo' && <ImagesPanel images={images} onChange={setImages} selected={picked} onSelect={setPicked} now={() => Math.max(0, seekTo.current - clip.start)} duration={clip.end - clip.start} where="clip_maker" />}

            <div className="lg:hidden">{marker}</div>

            {where === 'clips' && sound && moments.length > 0 && <AiPicks file={rec.file} moments={moments.map(m => ({ ...m, ...clipOf(m) }))} onPicks={takePicks} />}
          </div>
        </div>
      )}
    </div>
  )
}

/** Catch live's moments that fall inside this recording, from the channel with the most of them. */
function chatMarks(file: File, seconds: number) {
  try {
    const all = marksInRecording(readCaught(localStorage.getItem(CAUGHT_KEY)), file.lastModified, seconds)
    const count = (login: string) => all.filter(m => m.caught.login === login).length
    const most = all.map(m => m.caught.login).sort((a, b) => count(b) - count(a))[0]
    return all.filter(m => m.caught.login === most)
  } catch { return [] }
}

/** One line of captions, saved when the person leaves the box. */
function CaptionLine({ line, onChange }: { line: Line; onChange: (text: string) => void }) {
  const text = line.words.map(w => w.text).join(' ')
  const [draft, setDraft] = useState(text)
  return (
    <li className="flex items-center gap-2">
      <span className="w-10 shrink-0 font-mono text-[10px] text-ink-faint">{clock(line.words[0]?.start ?? 0)}</span>
      <input value={draft} onChange={e => setDraft(e.target.value)} onBlur={() => { if (draft !== text) onChange(draft) }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} aria-label="Caption text" className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-edge bg-void px-2.5 text-base text-ink-high outline-none focus:border-edge-lit sm:text-xs" />
      <button type="button" onClick={() => onChange('')} aria-label="Remove this line" className="flex h-10 w-10 shrink-0 items-center justify-center text-ink-faint hover:text-ink-high"><X size={14} /></button>
    </li>
  )
}
