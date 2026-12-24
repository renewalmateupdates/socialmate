'use client'
// The paid step: an AI listens to the moments found and ranks them, with a
// title, a caption and hashtags for each. Uses one AI edit: Pro and Agency come
// with some, and the add-on and top-ups sell more (lib/video-edit.ts).
// Everything else in the clip maker is free without it.
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2, Sparkles } from 'lucide-react'
import { track } from '@/lib/analytics'
import { PICKS_CLIP_S, PICKS_MAX_CLIPS, type Pick } from '@/lib/clips/picks'
import { packSound } from '@/lib/clips/listen'
import type { Moment } from '@/lib/clips/moments'
import { refillDay } from '@/lib/video-edit'

interface Status {
  allowed: boolean
  planEdits: number
  planLeft: number
  planRefills: string
  monthLeft: number
  packLeft: number
  offer: { pro: { edits: number; price: string }; monthly: { edits: number; price: string }; pack: { edits: number; price: string } }
}

export default function AiPicks({ file, moments, onPicks }: { file: File; moments: Moment[]; onPicks: (picks: (Pick & { id: string })[]) => void }) {
  const [status, setStatus] = useState<Status | null>(null)
  const [about, setAbout] = useState('')
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState(0)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/video-edit'), data = await res.json()
      if (data.offer) setStatus(data)
    } catch { /* the panel stays quiet; the free tools don't need it */ }
  }, [])
  useEffect(() => { void load() }, [load])

  async function ask() {
    setProblem(''); setDone(0)
    const chosen = moments.slice(0, PICKS_MAX_CLIPS)
    try {
      const form = new FormData()
      form.set('about', about.trim())
      for (let i = 0; i < chosen.length; i++) {
        setBusy(`Preparing clip ${i + 1} of ${chosen.length}`)
        const m = chosen[i], long = m.end - m.start > PICKS_CLIP_S
        const from = long ? Math.min(Math.max(m.start, m.peak - PICKS_CLIP_S * 0.6), m.end - PICKS_CLIP_S) : m.start
        form.append('clip', await packSound(file, from, long ? from + PICKS_CLIP_S : m.end), `${i}.aac`)
      }
      setBusy('Listening, up to a minute')
      const res = await fetch('/api/clips/picks', { method: 'POST', body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !Array.isArray(data.picks)) throw new Error(data.error || 'The AI could not judge these clips. Your edit was not used.')
      onPicks((data.picks as Pick[]).map(p => ({ ...p, id: chosen[p.clip].id })))
      setDone(data.picks.length)
      track('clip_ai_picks', { ok: true, count: data.picks.length })
    } catch (e) {
      const why = e instanceof Error ? e.message : 'The AI could not judge these clips.'
      setProblem(why)
      track('clip_ai_picks', { ok: false, reason: why.slice(0, 100) })
    } finally { setBusy(''); void load() }
  }

  if (!status) return null
  const left = status.planLeft + status.monthLeft + status.packLeft
  const more = `${status.offer.monthly.price} a month for ${status.offer.monthly.edits}, or ${status.offer.pack.edits} for ${status.offer.pack.price} once`
  return (
    <section className="rounded-2xl border border-edge bg-panel p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold text-ink-high"><Sparkles size={15} className="text-amber" /> AI picks</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        An AI listens to your moments, ranks them by what people would stop for, and writes a title, a caption and hashtags for each. Only their sound is sent, to Google&apos;s Gemini. We don&apos;t keep it.
      </p>
      {status.allowed ? (
        <>
          <label className="mt-3 block text-xs font-semibold text-ink-body">What is this recording? (optional)
            <input value={about} onChange={e => setAbout(e.target.value)} maxLength={200} placeholder="Horror game stream, first time playing" className="mt-1 min-h-[44px] w-full rounded-xl border border-edge bg-void px-3 text-base text-ink-high outline-none focus:border-edge-lit sm:text-sm" />
          </label>
          <button type="button" onClick={() => void ask()} disabled={!!busy || !moments.length} className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber/50 bg-amber/10 px-4 text-sm font-bold text-ink-high transition-colors hover:bg-amber/20 disabled:opacity-60">
            {busy ? <><Loader2 size={15} className="animate-spin" /> {busy}</> : <><Sparkles size={15} /> Rank and title them (uses 1 AI edit)</>}
          </button>
          <p className="mt-2 text-xs text-ink-faint">{left} AI {left === 1 ? 'edit' : 'edits'} left.</p>
        </>
      ) : (
        <p className="mt-3 text-xs leading-relaxed text-ink-body">
          {status.planEdits > 0
            ? <>You used the {status.planEdits} AI edits your plan includes this month. They refill {refillDay(status.planRefills, true)}. Need more now? {more}.</>
            : <>Each go uses one AI edit. {status.offer.pro.edits} a month come with Pro, {status.offer.pro.price} a month. Or buy only the edits: {more}. Everything else here is free.</>}{' '}
          <span className="flex flex-wrap gap-x-5">
            {!(status.planEdits > 0) && <Link href="/pricing" className="inline-flex min-h-[44px] items-center font-bold text-amber underline underline-offset-4">See Pro</Link>}
            <Link href="/create?tab=ai" className="inline-flex min-h-[44px] items-center font-bold text-amber underline underline-offset-4">Get AI edits</Link>
          </span>
        </p>
      )}
      {done > 0 && !busy && <p role="status" className="mt-2 text-xs text-jade">Ranked {done} {done === 1 ? 'clip' : 'clips'}. The best is first.</p>}
      {problem && <p role="alert" className="mt-2 text-xs text-red-400">{problem}</p>}
    </section>
  )
}
