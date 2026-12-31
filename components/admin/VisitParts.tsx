'use client'
import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { Tally } from '@/lib/visit-summary'

const RANGES = [{ days: 1, label: '24 hours' }, { days: 7, label: '7 days' }, { days: 30, label: '30 days' }, { days: 90, label: '90 days' }]
export const whole = new Intl.NumberFormat('en-US')

/** One read of /api/admin/analytics for the days picked, and again on Refresh. */
export function useVisits<T>(query = '') {
  const [days, setDays] = useState(7)
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    let left = false
    void (async () => {
      setBusy(true)
      try {
        const res = await fetch(`/api/admin/analytics?days=${days}${query}`, { cache: 'no-store' })
        const body = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(body.error ?? `The server answered ${res.status}`)
        if (!left) { setData(body); setError(null) }
      } catch (err) {
        if (!left) setError(err instanceof Error ? err.message : 'Could not read the visits.')
      }
      if (!left) setBusy(false)
    })()
    return () => { left = true }
  }, [days, query, turn])
  const again = useCallback(() => setTurn(t => t + 1), [])
  return { days, setDays, data, error, busy, again }
}

export function Picker<T extends string | number>({ label, options, value, onPick }: { label: string; options: { value: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="cmd-picker" role="group" aria-label={label}>
      {options.map(o => <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onPick(o.value)}>{o.label}</button>)}
    </div>
  )
}

export function RangeAndRefresh({ days, setDays, busy, again }: { days: number; setDays: (d: number) => void; busy: boolean; again: () => void }) {
  return (
    <>
      <Picker label="Days shown" options={RANGES.map(r => ({ value: r.days, label: r.label }))} value={days} onPick={setDays} />
      <button type="button" className="cmd-btn" disabled={busy} onClick={again}>
        <RefreshCw size={14} className={busy ? 'cmd-turning' : ''} /> {busy ? 'Reading' : 'Refresh'}
      </button>
    </>
  )
}

/** A list with a bar behind each row, the first eight until someone asks for the rest. */
export function TallyPanel({ id, title, note, rows, empty = 'Nothing yet.' }: { id: string; title: string; note?: string; rows: Tally[]; empty?: string }) {
  const [all, setAll] = useState(false)
  const most = rows[0]?.count ?? 1
  return (
    <section className="cmd-panel" aria-labelledby={id}>
      <div className="cmd-panel-head"><h2 id={id}>{title}</h2>{note && <span className="cmd-note">{note}</span>}</div>
      {rows.length === 0 ? <p className="cmd-note">{empty}</p> : (
        <ol className="cmd-tally">
          {(all ? rows : rows.slice(0, 8)).map(r => (
            <li key={r.name}>
              <i style={{ width: `${Math.max(1, (r.count / most) * 100)}%` }} aria-hidden="true" />
              <span title={r.name}>{r.name}</span><b>{whole.format(r.count)}</b>
            </li>
          ))}
        </ol>
      )}
      {rows.length > 8 && <button type="button" className="cmd-more" onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>}
    </section>
  )
}

export function slotName(at: string, days: number): string {
  return days === 1
    ? new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', timeZone: 'America/New_York' })
    : new Date(`${at}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** A line over time. The number under the pointer is read out below it, so it works by touch and keyboard too. */
export function LineChart({ points, label, say, top: atLeast = 4 }: { points: { name: string; value: number | null }[]; label: string; say: (value: number) => string; top?: number }) {
  const [at, setAt] = useState<number | null>(null)
  const W = 1000, H = 220
  const top = Math.max(atLeast, ...points.map(p => p.value ?? 0)) * 1.08
  const x = (i: number) => (points.length < 2 ? W / 2 : (i / (points.length - 1)) * W)
  const y = (v: number) => H - (v / top) * H
  // A day with no reading breaks the line instead of falling to zero.
  const runs: number[][] = []
  points.forEach((p, i) => {
    if (p.value === null) return
    const run = runs[runs.length - 1]
    if (run && run[run.length - 1] === i - 1) run.push(i)
    else runs.push([i])
  })
  const shown = at === null ? null : points[at]
  const move = (left: number, width: number, clientX: number) => setAt(Math.min(points.length - 1, Math.max(0, Math.round(((clientX - left) / width) * (points.length - 1)))))
  const ticks = [0, Math.floor((points.length - 1) / 2), points.length - 1].filter((n, i, a) => a.indexOf(n) === i)
  return (
    <div className="cmd-line">
      <p className="cmd-line-read" aria-live="polite">{shown ? <><b>{shown.name}</b> {shown.value === null ? 'no reading' : say(shown.value)}</> : label}</p>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" tabIndex={0}
        aria-label={`${label}. ${points.filter(p => p.value !== null).map(p => `${p.name}: ${say(p.value!)}`).join('. ')}`}
        onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); move(r.left, r.width, e.clientX) }}
        onPointerDown={e => { const r = e.currentTarget.getBoundingClientRect(); move(r.left, r.width, e.clientX) }}
        onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
        onKeyDown={e => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
          e.preventDefault()
          setAt(a => Math.min(points.length - 1, Math.max(0, (a ?? points.length) + (e.key === 'ArrowLeft' ? -1 : 1))))
        }}>
        {[0.25, 0.5, 0.75].map(f => <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} className="cmd-line-grid" />)}
        {runs.map(run => (
          <g key={run[0]}>
            <path className="cmd-line-fill" d={`M${x(run[0])},${H} ${run.map(i => `L${x(i)},${y(points[i].value!)}`).join(' ')} L${x(run[run.length - 1])},${H} Z`} />
            <path className="cmd-line-stroke" d={run.length === 1 ? `M${Math.max(0, x(run[0]) - 6)},${y(points[run[0]].value!)} h12` : run.map((i, n) => `${n ? 'L' : 'M'}${x(i)},${y(points[i].value!)}`).join(' ')} />
          </g>
        ))}
        {at !== null && <line x1={x(at)} x2={x(at)} y1={0} y2={H} className="cmd-line-at" />}
      </svg>
      <div className="cmd-line-ticks" aria-hidden="true">{ticks.map(i => <span key={i}>{points[i]?.name}</span>)}</div>
    </div>
  )
}
