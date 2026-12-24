'use client'
// Type words, get a vertical video: bold words on color, words over your own
// photos, or Tomo saying them. All of it is made in this browser by the same
// engine as the clip maker, so nothing is uploaded and it costs us nothing.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Download, ImagePlus, Loader2, Music, Pause, Play, Upload, X } from 'lucide-react'
import { track } from '@/lib/analytics'
import { START_FROM_CLIP, saveHandoff } from '@/lib/clips/handoff'
import { download, finishVideo } from '@/lib/video/finish'
import { RenderStopped } from '@/lib/video/render'
import { audioContext, decodeVoice } from '@/lib/video/voice'
import type { Source } from '@/lib/video/scene'
import { LOOKS, MAX_PHOTOS, PALETTES, drawWords, type Look, type Palette, type TomoPoses, type WordsScene } from '@/lib/words/draw'
import { MOODS, TRACKS, musicFor, type Mood } from '@/lib/words/music'
import { MAX_CHARS, PACES, SHORT_MAX_S, captionOf, lengthOf, scenesOf, type Pace } from '@/lib/words/script'

const W = 540, H = 960
const DRAFT_KEY = 'sm_words_draft'
const MAX_MUSIC_BYTES = 50 * 1024 * 1024
const EXAMPLE = 'Nobody is watching yet.\nThat is the *best part*.\nTry things. Get them wrong. Find your voice.\nBy the time they show up, you will be *ready*.'

const chip = (on: boolean) => `min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors ${on ? 'border-amber bg-amber text-void' : 'border-edge bg-raised text-ink-body hover:border-edge-lit'}`
const heading = 'text-sm font-bold text-ink-high'
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const errorText = (e: unknown, or: string) => (e instanceof Error && e.message ? e.message : or)

function picture(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('unreadable'))
    img.src = src
  })
}

/** Drawn once at the size it is used, so a 12 megapixel photo isn't read again for every frame. */
function sized(img: HTMLImageElement, longest: number): Source {
  const w = img.naturalWidth || 512, h = img.naturalHeight || 512, s = Math.min(1, longest / Math.max(w, h))
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) })
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('unreadable')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, c.width, c.height)
  return { image: c, w: c.width, h: c.height }
}

let poses: Promise<TomoPoses> | null = null
function loadTomo(): Promise<TomoPoses> {
  const one = async (name: string) => {
    const img = await picture(`/tomo/${name}.svg`), c = Object.assign(document.createElement('canvas'), { width: 720, height: 720 })
    c.getContext('2d')?.drawImage(img, 0, 0, 720, 720)
    return c
  }
  poses ??= Promise.all(['talk', 'idle', 'idle-blink', 'happy'].map(one)).then(([talk, rest, blink, happy]) => ({ talk, rest, blink, happy })).catch(e => { poses = null; throw e })
  return poses
}

interface Photo { id: string; name: string; url: string; source: Source }
interface Song { id: string; name: string; loop: number; rate: number; channels: Float32Array[] }

export default function WordsVideo({ active = true }: { active?: boolean }) {
  const [text, setText] = useState('')
  const [look, setLook] = useState<Look>('color')
  const [palette, setPalette] = useState<Palette>(PALETTES[0])
  const [pace, setPace] = useState<Pace>('normal')
  const [photos, setPhotos] = useState<Photo[]>([])
  const [tomo, setTomo] = useState<TomoPoses | null>(null)
  const [mood, setMood] = useState<Mood>('lofi')
  const [song, setSong] = useState<Song | null>(null)
  const [songLoading, setSongLoading] = useState<string | null>(null)
  const [volume, setVolume] = useState(70)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [work, setWork] = useState<number | null>(null)
  const [problem, setProblem] = useState('')
  const [saved, setSaved] = useState('')

  const canvas = useRef<HTMLCanvasElement>(null)
  const stop = useRef<AbortController | null>(null)
  const sound = useRef<{ node: AudioBufferSourceNode; gain: GainNode } | null>(null)
  const wanted = useRef('')
  const urls = useRef<string[]>([])

  const scenes = useMemo(() => scenesOf(text, pace), [text, pace])
  const total = lengthOf(scenes)
  const font = typeof document === 'undefined' ? 'sans-serif' : getComputedStyle(document.body).fontFamily || 'sans-serif'
  const scene: WordsScene = useMemo(() => ({ scenes, look, palette, photos: photos.map(p => p.source), tomo, font }), [scenes, look, palette, photos, tomo, font])
  const music = useMemo(() => (song && total > 0 ? musicFor(song.channels, song.rate, song.loop, total) : null), [song, total])
  const busy = work !== null

  useEffect(() => {
    try { const kept = localStorage.getItem(DRAFT_KEY); if (kept) setText(kept.slice(0, MAX_CHARS)) } catch { /* storage blocked */ }
    const made = urls.current
    return () => { stop.current?.abort(); made.forEach(u => URL.revokeObjectURL(u)) }
  }, [])

  // ── Playing ──

  const paint = useCallback((t: number) => {
    const ctx = canvas.current?.getContext('2d', { alpha: false })
    if (ctx) drawWords(ctx, scene, t, W, H)
  }, [scene])
  useEffect(() => { if (!playing) paint(Math.min(time, Math.max(0, total - 0.01))) }, [paint, playing, time, total])
  // The page's font can arrive after the first drawing.
  useEffect(() => { void document.fonts?.ready.then(() => paint(0)) }, [paint])

  const hush = useCallback(() => {
    try { sound.current?.node.stop() } catch { /* already over */ }
    sound.current = null
  }, [])
  useEffect(() => { if (sound.current) sound.current.gain.gain.value = volume / 100 }, [volume])

  const from = useRef(0)
  useEffect(() => {
    if (!playing || !(total > 0)) return
    const ctx = audioContext(), start = from.current >= total - 0.05 ? 0 : from.current
    if (music && song) {
      const buffer = new AudioBuffer({ length: music[0].length, numberOfChannels: music.length, sampleRate: song.rate })
      music.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i))
      const node = ctx.createBufferSource(), gain = ctx.createGain()
      node.buffer = buffer
      gain.gain.value = volume / 100
      node.connect(gain).connect(ctx.destination)
      node.start(0, start)
      sound.current = { node, gain }
    }
    const began = performance.now()
    let frame = 0
    const tick = () => {
      const t = start + (performance.now() - began) / 1000
      if (t >= total) { from.current = 0; setTime(0); setPlaying(false); return }
      from.current = t
      paint(t)
      setTime(t)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); hush() }
    // `volume` is left out on purpose: it is changed on the playing sound above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, music, song, total, paint, hush])

  // Another tab on the page was opened: the music stops with it.
  useEffect(() => { if (!active) setPlaying(false) }, [active])

  function seek(t: number) { setPlaying(false); from.current = t; setTime(t) }

  // ── Changing it ──

  function type(next: string, caret: number) {
    const kept = next.slice(0, MAX_CHARS)
    setText(kept); setSaved(''); setPlaying(false)
    try { localStorage.setItem(DRAFT_KEY, kept) } catch { /* storage blocked */ }
    // Show the screen being typed, whole. Play starts at its beginning.
    const all = scenesOf(kept, pace), now = all[Math.max(0, scenesOf(kept.slice(0, caret), pace).length - 1)]
    from.current = now?.start ?? 0; setTime(now ? now.end - 0.02 : 0)
  }

  async function pickLook(next: Look) {
    setLook(next); setSaved('')
    if (next === 'tomo') {
      setPalette(PALETTES[5])
      try { setTomo(await loadTomo()) } catch { setProblem('Tomo could not load. Check your connection and press her again.') }
    }
  }

  async function addPhotos(files: FileList | null) {
    const chosen = Array.from(files ?? [])
    if (!chosen.length) return
    setProblem('')
    const room = MAX_PHOTOS - photos.length, next: Photo[] = []
    let missed = 0
    for (const f of chosen.slice(0, room)) {
      const url = URL.createObjectURL(f)
      try { next.push({ id: crypto.randomUUID(), name: f.name, url, source: sized(await picture(url), 2200) }); urls.current.push(url) }
      catch { URL.revokeObjectURL(url); missed++ }
    }
    setPhotos(p => [...p, ...next]); setSaved('')
    if (missed) setProblem(`This browser could not open ${missed === 1 ? 'one of those pictures' : `${missed} of those pictures`}. JPG, PNG and WebP work everywhere; iPhone HEIC photos open in Safari.`)
    else if (chosen.length > room) setProblem(`A video takes up to ${MAX_PHOTOS} photos, so the rest were left out.`)
  }

  const pickTrack = useCallback(async (id: string) => {
    const t = TRACKS.find(x => x.id === id)
    if (!t) return
    wanted.current = id; setSongLoading(id); setProblem('')
    try {
      const res = await fetch(`/music/${id}.mp3`)
      if (!res.ok) throw new Error(`music ${res.status}`)
      const b = await decodeVoice(await res.blob())
      // A second press while the first was loading wins.
      if (wanted.current !== id) return
      setSong({ id, name: t.name, loop: Math.min(t.seconds, b.duration), rate: b.sampleRate, channels: Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => b.getChannelData(c)) })
      setSaved('')
    } catch (e) {
      console.warn('[words] music', e)
      if (wanted.current === id) setProblem('That track could not load. Check your connection and press it again.')
    } finally { if (wanted.current === id) setSongLoading(null) }
  }, [])

  async function ownMusic(file: File | undefined) {
    if (!file) return
    setProblem('')
    if (file.size > MAX_MUSIC_BYTES) { setProblem('That file is over 50 MB. Use an MP3 or M4A.'); return }
    wanted.current = 'own'; setSongLoading('own')
    try {
      const b = await decodeVoice(file)
      if (wanted.current !== 'own') return
      setSong({ id: 'own', name: file.name, loop: b.duration, rate: b.sampleRate, channels: Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => b.getChannelData(c)) })
      setSaved('')
    } catch { if (wanted.current === 'own') setProblem('This browser could not read that file. Use an MP3, M4A or WAV.') }
    finally { if (wanted.current === 'own') setSongLoading(null) }
  }

  // ── Making it ──

  async function make(signal: AbortSignal): Promise<Blob> {
    await document.fonts?.ready
    return finishVideo({
      segments: [{ start: 0, end: total }], width: 1080, height: 1920,
      draw: (ctx, _src, t) => drawWords(ctx, scene, t, 1080, 1920),
      volume: 0, voices: music && song ? [{ at: 0, gain: volume / 100, sampleRate: song.rate, channels: music }] : [],
      mustFit: true, onProgress: setWork, signal,
    }, 'words')
  }

  async function finish(to: 'save' | 'post') {
    if (busy) return
    if (!scenes.length) { setProblem('Type a line first. That is the whole video.'); return }
    if (look === 'photos' && !photos.length) { setProblem('Add a photo first, or pick Big words.'); return }
    setPlaying(false); setProblem(''); setSaved(''); setWork(0)
    const ctl = new AbortController()
    stop.current = ctl
    const words = captionOf(text), name = `${words.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'words'}.mp4`
    try {
      const blob = await make(ctl.signal)
      track('words_video_made', { to, look, seconds: Math.round(total), music: song ? (song.id === 'own' ? 'own' : song.id) : 'none', photos: look === 'photos' ? photos.length : 0 })
      if (to === 'post' && (await saveHandoff({ blob, name, caption: words, hashtags: [] }))) { window.location.assign(START_FROM_CLIP); return }
      download(blob, name)
      setSaved(to === 'save' ? 'Saved to your downloads.' : 'This browser won’t let a page keep files, so it was saved to your downloads. Add it in Video Studio.')
    } catch (e) {
      if (!(e instanceof RenderStopped)) setProblem(errorText(e, 'The video could not be made. Try again.'))
    }
    setWork(null)
  }

  // ── The screen ──

  // Beside the preview on a computer, after the last choice on a phone.
  const actions = (
    <>
      {problem && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">{problem}</p>}
      {busy ? (
        <div className="rounded-2xl border border-edge bg-panel p-3" role="status">
          <div className="flex items-center justify-between gap-3 text-sm"><span className="font-semibold text-ink-high">Making your video: {Math.round(work * 100)}%</span>
            <button type="button" onClick={() => stop.current?.abort()} className="min-h-[44px] rounded-lg border border-edge px-3 text-xs font-semibold">Stop</button></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-amber" style={{ width: `${work * 100}%` }} /></div>
        </div>
      ) : (
        <>
          <button type="button" onClick={() => void finish('post')} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber px-4 text-sm font-bold text-void hover:opacity-90">Post to TikTok or Shorts <ArrowRight size={16} /></button>
          <button type="button" onClick={() => void finish('save')} className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border border-edge bg-raised px-2 text-sm font-bold text-ink-high hover:border-edge-lit"><Download size={15} /> Save the video</button>
        </>
      )}
      {saved && <p role="status" className="flex items-start gap-1.5 text-xs text-jade"><Check size={14} className="mt-0.5 shrink-0" /> {saved}</p>}
      <p className="text-xs text-ink-muted">Free, with no watermark. It is made on your device. To say it in your own voice, press Post and record over it in Video Studio.</p>
    </>
  )

  return (
    <div className="dark rounded-3xl border border-edge bg-void p-3 text-ink-body sm:p-5">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          <div>
            <label htmlFor="words-text" className={heading}>What do you want to say?</label>
            <textarea
              id="words-text" value={text} disabled={busy} rows={7} maxLength={MAX_CHARS} placeholder={EXAMPLE.replace(/\*/g, '')}
              onChange={e => type(e.target.value, e.target.selectionStart)}
              className="mt-2 w-full rounded-xl border border-edge bg-panel p-3 text-base leading-relaxed text-ink-high outline-none placeholder:text-ink-faint focus:border-edge-lit"
            />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink-muted">
              <span>A new line starts a new screen. Put *stars* around a word to color it.</span>
              {text
                ? <span className="tabular-nums">{scenes.length} {scenes.length === 1 ? 'screen' : 'screens'}, {clock(total)}</span>
                : <button type="button" onClick={() => type(EXAMPLE, 0)} className="min-h-[44px] font-semibold text-amber">Try an example</button>}
            </div>
            {total > SHORT_MAX_S && <p className="mt-1 text-xs text-amber">Over 3 minutes, YouTube won&apos;t count it as a Short. Pick Quick, or cut a few lines.</p>}
          </div>
        </div>

        <div className="order-last min-w-0 space-y-6 lg:order-none lg:col-start-1 lg:row-start-2">
          <div>
            <h3 className={heading}>Look</h3>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {LOOKS.map(l => (
                <button key={l.id} type="button" aria-pressed={look === l.id} disabled={busy} onClick={() => void pickLook(l.id)} className={`${chip(look === l.id)} py-2 text-left`}>
                  <span className="text-sm">{l.name}</span><span className={`block text-[11px] font-normal ${look === l.id ? 'text-void/80' : 'text-ink-muted'}`}>{l.note}</span>
                </button>
              ))}
            </div>
            {look === 'photos' && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-2">
                  {photos.map((p, i) => (
                    <span key={p.id} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt={`Photo ${i + 1}`} className="h-24 w-16 rounded-lg object-cover" />
                      <button type="button" disabled={busy} aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos(all => all.filter(x => x.id !== p.id))} className="absolute -right-2 -top-2 flex h-11 w-11 items-start justify-end p-1"><span className="rounded-full bg-black/80 p-1 text-white"><X size={12} /></span></button>
                    </span>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <label className="flex h-24 min-w-[96px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-edge px-3 text-xs font-semibold hover:border-edge-lit focus-within:border-amber">
                      <ImagePlus size={18} /> {photos.length ? 'Add more' : 'Add photos'}
                      <input type="file" accept="image/*" multiple disabled={busy} className="sr-only" onClick={e => { e.currentTarget.value = '' }} onChange={e => void addPhotos(e.target.files)} />
                    </label>
                  )}
                </div>
                <p className="mt-2 text-xs text-ink-muted">They change along with your words, in this order. They stay on your device.</p>
              </div>
            )}
            {look !== 'photos' && (
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Colors">
                {PALETTES.map(p => (
                  <button key={p.id} type="button" aria-pressed={palette.id === p.id} disabled={busy} onClick={() => { setPalette(p); setSaved('') }} className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-2.5 text-xs font-semibold ${palette.id === p.id ? 'border-amber text-ink-high' : 'border-edge hover:border-edge-lit'}`}>
                    <span className="h-6 w-6 rounded-md" style={{ background: `linear-gradient(150deg, ${p.from}, ${p.to})` }} /> {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className={heading}>Speed</h3>
            <div className="mt-2 grid grid-cols-3 gap-2">{PACES.map(p => <button key={p.id} type="button" aria-pressed={pace === p.id} disabled={busy} onClick={() => { seek(0); setPace(p.id); setSaved('') }} className={chip(pace === p.id)}>{p.name}</button>)}</div>
          </div>

          <div>
            <h3 className={heading}>Music</h3>
            <div className="mt-2 flex flex-wrap gap-x-1 gap-y-2 sm:gap-x-2">
              <button type="button" aria-pressed={!song && !songLoading} disabled={busy} onClick={() => { wanted.current = ''; setSong(null); setSongLoading(null); setSaved('') }} className={chip(!song && !songLoading)}>None</button>
              {MOODS.map(m => <button key={m.id} type="button" aria-pressed={mood === m.id} onClick={() => setMood(m.id)} className={`min-h-[44px] border-b-2 px-2 text-xs sm:px-3 font-semibold ${mood === m.id ? 'border-amber text-ink-high' : 'border-transparent text-ink-muted hover:text-ink-high'}`}>{m.name}</button>)}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TRACKS.filter(t => t.mood === mood).map(t => (
                <button key={t.id} type="button" aria-pressed={song?.id === t.id} disabled={busy} onClick={() => void pickTrack(t.id)} className={`${chip(song?.id === t.id)} flex items-center gap-1.5 text-left`}>
                  {songLoading === t.id ? <Loader2 size={14} className="shrink-0 animate-spin" /> : <Music size={14} className="shrink-0" />} {t.name}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
              <label className="inline-flex min-h-[44px] max-w-full cursor-pointer items-center gap-2 text-xs font-semibold underline decoration-edge-lit underline-offset-4 hover:text-ink-high">
                {songLoading === 'own' ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} <span className="truncate">{song?.id === 'own' ? song.name : 'Use my own music'}</span>
                <input type="file" accept="audio/*" disabled={busy} className="sr-only" onClick={e => { e.currentTarget.value = '' }} onChange={e => void ownMusic(e.target.files?.[0])} />
              </label>
              {song && <label className="flex min-w-[180px] flex-1 items-center gap-3 text-xs text-ink-muted">Volume<input type="range" min={5} max={100} value={volume} disabled={busy} onChange={e => { setVolume(Number(e.target.value)); setSaved('') }} aria-label="Music volume" className="min-w-0 flex-1 accent-amber" /></label>}
            </div>
            <p className="mt-1 text-xs text-ink-muted">We made these tracks ourselves, so they are free to use in anything you post. With your own file, use music you have the rights to.</p>
          </div>
          <div className="space-y-2 lg:hidden">{actions}</div>
        </div>

        <div className="min-w-0 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <div className="relative mx-auto max-w-[220px] overflow-hidden lg:max-w-[300px] rounded-2xl border border-edge bg-panel">
            <canvas ref={canvas} width={W} height={H} role="img" aria-label="Your video" className="block w-full" />
            {!scenes.length && <p className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm font-semibold text-white/80">Your words show up here as you type.</p>}
          </div>
          <div className="mx-auto mt-2 flex max-w-[300px] items-center gap-2">
            <button type="button" disabled={!scenes.length || busy} onClick={() => { if (!playing) void audioContext(); setPlaying(p => !p) }} aria-label={playing ? 'Pause' : 'Play'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber text-void disabled:opacity-40">{playing ? <Pause size={18} /> : <Play size={18} />}</button>
            <input type="range" min={0} max={Math.max(0.1, total)} step={0.05} value={Math.min(time, total)} disabled={!scenes.length || busy} onChange={e => seek(Number(e.target.value))} aria-label="Go to a point in the video" aria-valuetext={clock(time)} className="min-h-[44px] min-w-0 flex-1 accent-amber" />
            <span className="w-9 text-right text-xs tabular-nums text-ink-muted">{clock(total)}</span>
          </div>

          <div className="mx-auto mt-3 hidden max-w-[300px] space-y-2 lg:block">{actions}</div>
        </div>
      </div>
    </div>
  )
}
