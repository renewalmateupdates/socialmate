'use client'
// Your own voice over a video: record it while the video plays, or add a
// recording you already have. Free, and it stays on this device until it is
// part of a video you post.
import { useCallback, useEffect, useRef, useState } from 'react'
import { AudioLines, Bookmark, BookmarkCheck, FileAudio, Loader2, Mic, Square, Trash2 } from 'lucide-react'
import { track } from '@/lib/analytics'
import {
  MAX_VOICES, MAX_VOICE_BYTES, decodeVoice, deleteLine, dropStart, listLines, micProblem, saveLine, startTake,
  type Take, type VoiceClip, type VoiceLine,
} from '@/lib/video/voice'

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
const newId = () => crypto.randomUUID()

export interface VoicePanelProps {
  voices: VoiceClip[]
  onChange: (next: VoiceClip[]) => void
  duck: number
  onDuck: (v: number) => void
  /** The moment the video is at now, in seconds. */
  now: () => number
  /**
   * Starts the video, muted, from where a take should begin, and answers with
   * that moment and when it really started moving (performance.now()).
   */
  roll: () => Promise<{ at: number; startedAt: number }>
  /** Stops the video and gives it its sound back. */
  cut: () => void
  /** Seconds a take may last: up to the end of the video. */
  maxSeconds: () => number
  /** Where it is used, for the numbers. */
  where: 'studio' | 'clip_maker'
}

export default function VoicePanel({ voices, onChange, duck, onDuck, now, roll, cut, maxSeconds, where }: VoicePanelProps) {
  const [state, setState] = useState<'idle' | 'opening' | 'recording' | 'reading'>('idle')
  const [seconds, setSeconds] = useState(0)
  const [level, setLevel] = useState(0)
  const [problem, setProblem] = useState('')
  const [lines, setLines] = useState<VoiceLine[]>([])
  const take = useRef<{ take: Take; at: number; lead: number } | null>(null)
  const latest = useRef(voices)
  useEffect(() => { latest.current = voices }, [voices])
  const stopVideo = useRef(cut)
  useEffect(() => { stopVideo.current = cut }, [cut])

  const refresh = useCallback(async () => setLines(await listLines()), [])
  useEffect(() => { void refresh() }, [refresh])
  // Leaving the panel mid-take turns the microphone off and gives the video its sound back.
  useEffect(() => () => {
    if (!take.current) return
    take.current.take.cancel()
    take.current = null
    stopVideo.current()
  }, [])

  const add = useCallback((clip: Omit<VoiceClip, 'id' | 'gain'>) => {
    onChange([...latest.current, { ...clip, id: newId(), gain: 1 }])
  }, [onChange])

  const finish = useCallback(async () => {
    const t = take.current
    if (!t) return
    take.current = null
    setState('reading')
    cut()
    try {
      const blob = await t.take.stop()
      const buffer = dropStart(await decodeVoice(blob), t.lead)
      if (buffer.duration < 0.2) throw new Error('short')
      add({ name: `Voice ${latest.current.length + 1}`, at: t.at, buffer, blob })
      track('voice_added', { from: 'mic', seconds: Math.round(buffer.duration), where })
    } catch {
      setProblem('That take came out empty. Press Record and try again.')
    }
    setState('idle')
  }, [add, cut, where])

  useEffect(() => {
    if (state !== 'recording') return
    const began = performance.now()
    const limit = maxSeconds()
    let frame = 0
    const tick = () => {
      const s = (performance.now() - began) / 1000
      setSeconds(s)
      setLevel(take.current?.take.level() ?? 0)
      if (s >= limit) { void finish(); return }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [state, finish, maxSeconds])

  async function record() {
    setProblem('')
    if (voices.length >= MAX_VOICES) { setProblem(`A video takes up to ${MAX_VOICES} recordings. Remove one to add another.`); return }
    setState('opening')
    let t: Take | null = null
    try {
      t = await startTake()
      const { at, startedAt } = await roll()
      take.current = { take: t, at, lead: Math.max(0, (startedAt - t.startedAt) / 1000) }
      setSeconds(0)
      setState('recording')
    } catch (e) {
      t?.cancel()
      cut()
      setProblem(micProblem(e))
      track('voice_failed', { reason: e instanceof Error ? e.name : 'unknown', where })
      setState('idle')
    }
  }

  async function openFile(file: File | undefined) {
    setProblem('')
    if (!file) return
    if (voices.length >= MAX_VOICES) { setProblem(`A video takes up to ${MAX_VOICES} recordings. Remove one to add another.`); return }
    if (file.size > MAX_VOICE_BYTES) { setProblem('That recording is over 50 MB. Export a shorter one.'); return }
    setState('reading')
    try {
      const buffer = await decodeVoice(file)
      add({ name: file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Recording', at: now(), buffer, blob: file })
      track('voice_added', { from: 'file', seconds: Math.round(buffer.duration), where })
    } catch {
      setProblem('This browser could not read that recording. MP3, M4A and WAV work everywhere.')
    }
    setState('idle')
  }

  async function placeLine(line: VoiceLine) {
    setProblem('')
    try {
      add({ name: line.name, at: now(), buffer: await decodeVoice(line.blob), blob: line.blob })
      track('voice_added', { from: 'line', seconds: Math.round(line.seconds), where })
    } catch { setProblem('That saved line would not open.') }
  }

  async function keep(clip: VoiceClip) {
    if (!clip.blob) return
    try {
      await saveLine({ id: clip.id, name: clip.name, seconds: clip.buffer.duration, savedAt: Date.now(), blob: clip.blob })
      await refresh()
    } catch { setProblem('This browser would not save it. Private windows keep nothing; try a normal one.') }
  }

  const patch = (id: string, p: Partial<VoiceClip>) => onChange(voices.map(v => (v.id === id ? { ...v, ...p } : v)))
  const busy = state !== 'idle'

  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-bold text-ink-muted uppercase tracking-wider">Your voice</p>
        <p className="mt-1 text-xs text-ink-muted">
          Talk over the video. It plays silently while you record, starting where it is now.
        </p>
      </div>

      {state === 'recording' ? (
        <button onClick={() => void finish()} className="flex w-full min-h-[48px] items-center justify-center gap-3 rounded-xl bg-red-600 px-4 text-sm font-bold text-white">
          <Square size={14} fill="currentColor" strokeWidth={0} /> Stop
          <span className="font-mono tabular-nums">{clock(seconds)}</span>
          <span className="h-1.5 w-16 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
            <span className="block h-full bg-white" style={{ width: `${Math.round(level * 100)}%` }} />
          </span>
        </button>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void record()} disabled={busy} className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#fe2c55] px-4 text-sm font-bold text-white disabled:opacity-60">
            {state === 'opening' ? <Loader2 size={15} className="animate-spin" /> : <Mic size={15} strokeWidth={2} />}
            {state === 'opening' ? 'Opening the microphone…' : 'Record my voice'}
          </button>
          <label className={`inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-edge/60 bg-panel px-4 text-sm font-semibold text-ink-body hover:border-edge-lit ${busy ? 'pointer-events-none opacity-60' : ''}`}>
            {state === 'reading' ? <Loader2 size={15} className="animate-spin" /> : <FileAudio size={15} strokeWidth={2} />}
            Add a recording
            <input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm" className="hidden" disabled={busy}
              onClick={e => { e.stopPropagation(); e.currentTarget.value = '' }} onChange={e => void openFile(e.target.files?.[0])} />
          </label>
        </div>
      )}
      {problem && <p role="alert" className="text-xs text-red-400">{problem}</p>}

      {voices.map(v => {
        const kept = lines.some(l => l.id === v.id)
        return (
          <div key={v.id} className="space-y-2 rounded-xl border border-edge/60 bg-panel/60 p-3">
            <div className="flex items-center gap-2">
              <AudioLines size={15} strokeWidth={2} className="shrink-0 text-[#fe2c55]" />
              <input value={v.name} onChange={e => patch(v.id, { name: e.target.value.slice(0, 60) })} aria-label="Name of this recording"
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-ink-high outline-none" />
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-ink-muted">{clock(v.buffer.duration)}</span>
              {v.blob && (
                <button onClick={() => void keep(v)} disabled={kept} aria-label={kept ? 'Saved to your lines' : 'Save to your lines'} title={kept ? 'Saved to your lines' : 'Save to your lines'}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-ink-high disabled:text-jade">
                  {kept ? <BookmarkCheck size={15} strokeWidth={2} /> : <Bookmark size={15} strokeWidth={2} />}
                </button>
              )}
              <button onClick={() => onChange(voices.filter(x => x.id !== v.id))} aria-label={`Remove ${v.name}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-red-400">
                <Trash2 size={15} strokeWidth={2} />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-muted">
              <span>Starts at <span className="font-mono tabular-nums text-ink-high">{clock(v.at)}</span></span>
              <button onClick={() => patch(v.id, { at: now() })} className="min-h-[36px] rounded-lg border border-edge/60 px-3 font-semibold text-ink-body hover:border-edge-lit">Move to here</button>
              <label className="flex min-w-[140px] flex-1 items-center gap-2">Loudness
                <input type="range" min={0} max={200} value={Math.round(v.gain * 100)} onChange={e => patch(v.id, { gain: Number(e.target.value) / 100 })} className="min-w-0 flex-1 accent-[#fe2c55]" />
              </label>
            </div>
          </div>
        )
      })}

      {voices.length > 0 && (
        <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
          <span>The video’s sound while you talk</span>
          <input type="range" min={0} max={100} value={Math.round(duck * 100)} onChange={e => onDuck(Number(e.target.value) / 100)} className="min-w-[120px] flex-1 accent-[#fe2c55]" />
          <span className="w-9 text-right font-mono tabular-nums">{Math.round(duck * 100)}%</span>
        </label>
      )}

      {lines.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs text-ink-muted">Your saved lines, on this device</p>
          <div className="flex flex-wrap gap-2">
            {lines.map(l => (
              <span key={l.id} className="inline-flex max-w-full items-center rounded-xl border border-edge/60 bg-panel">
                <button onClick={() => void placeLine(l)} disabled={busy} className="min-h-[40px] min-w-0 truncate px-3 text-xs font-semibold text-ink-body hover:text-ink-high disabled:opacity-60">
                  {l.name} <span className="font-mono text-ink-faint">{clock(l.seconds)}</span>
                </button>
                <button onClick={async () => { await deleteLine(l.id).catch(() => {}); await refresh() }} aria-label={`Delete the saved line ${l.name}`} className="flex h-10 w-9 shrink-0 items-center justify-center text-ink-faint hover:text-red-400">
                  <Trash2 size={13} strokeWidth={2} />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
      <p className="text-[11px] leading-relaxed text-ink-faint">
        Your voice is yours. Recordings stay on this device and are never sent to SocialMate on their own, only inside a video you post.
      </p>
    </div>
  )
}
