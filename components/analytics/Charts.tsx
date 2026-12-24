'use client'
import { useState } from 'react'
import { chartBars, niceTop } from '@/lib/analytics-stats'

// One series, one color, chosen for each theme: a chart's bars and cells only.
export const CHART_COLOR = '[--chart:#B4740A] dark:[--chart:#C9821A]'

const short = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const posts = (n: number) => `${n.toLocaleString('en-US')} post${n === 1 ? '' : 's'}`

export function PostsChart({ days }: { days: { date: string; count: number }[] }) {
  const [on, setOn] = useState<number | null>(null)
  const bars = chartBars(days)
  const top = niceTop(Math.max(...bars.map(b => b.count)))
  const name = (b: { from: string; to: string }) => (b.from === b.to ? short(b.from) : `${short(b.from)} to ${short(b.to)}`)
  const best = bars.reduce((a, b) => (b.count > a.count ? b : a))
  const shown = on === null ? null : bars[on]
  const labels = new Set([0, Math.floor((bars.length - 1) / 2), bars.length - 1])

  return (
    <div className={CHART_COLOR}>
      <p className="text-xs text-app-muted h-5" aria-live="polite">
        {shown
          ? <><span className="font-bold text-theme">{posts(shown.count)}</span> {name(shown)}</>
          : best.count > 0 ? <>Most in one {bars[0].from === bars[0].to ? 'day' : 'week'}: <span className="font-bold text-theme">{posts(best.count)}</span>, {name(best)}</> : null}
      </p>
      <div className="flex gap-2 mt-1" role="img" aria-label={`Posts from ${short(days[0].date)} to ${short(days[days.length - 1].date)}, ${posts(days.reduce((n, d) => n + d.count, 0))} in all. The table below has every number.`}>
        <div className="flex flex-col justify-between h-36 text-[11px] text-app-faint tabular-nums text-right w-6 -my-1.5">
          <span>{top.toLocaleString('en-US')}</span><span>{(top / 2).toLocaleString('en-US')}</span><span>0</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="relative h-[8.25rem] border-b border-theme" onPointerLeave={() => setOn(null)}>
            <div className="absolute inset-x-0 top-0 border-t border-theme" /><div className="absolute inset-x-0 top-1/2 border-t border-theme" />
            <div className="absolute inset-0 flex">
              {bars.map((b, i) => (
                <div key={b.from} className="flex-1 h-full flex items-end justify-center px-px" onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
                  <div className={`w-full max-w-6 rounded-t bg-[var(--chart)] transition-opacity ${on !== null && on !== i ? 'opacity-50' : ''}`}
                    style={{ height: b.count === 0 ? 0 : `max(3px, ${(b.count / top) * 100}%)` }} />
                </div>
              ))}
            </div>
          </div>
          <div className="relative h-5 mt-1 text-[11px] text-app-faint">
            {bars.map((b, i) => labels.has(i) && (
              <span key={b.from} className={`absolute whitespace-nowrap ${i === 0 ? 'left-0' : i === bars.length - 1 ? 'right-0' : '-translate-x-1/2'}`}
                style={i === 0 || i === bars.length - 1 ? undefined : { left: `${((i + 0.5) / bars.length) * 100}%` }}>{short(b.from)}</span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-1">
        <summary className="text-xs font-semibold text-app-muted cursor-pointer min-h-[44px] md:min-h-0 flex items-center w-fit">See the numbers</summary>
        <div className="max-h-64 overflow-y-auto mt-2 border border-theme rounded-xl">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-app-faint"><th className="px-3 py-2 font-semibold">When</th><th className="px-3 py-2 font-semibold text-right">Posts</th></tr></thead>
            <tbody>{[...bars].reverse().map(b => (
              <tr key={b.from} className="border-t border-theme"><td className="px-3 py-1.5">{name(b)}</td><td className="px-3 py-1.5 text-right tabular-nums">{b.count}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const hourName = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`

/** The day and hour with the most posts, in words. */
export function busiest(grid: number[][]): { day: string; hour: string; count: number } | null {
  let best: { day: string; hour: string; count: number } | null = null
  grid.forEach((row, d) => row.forEach((count, h) => { if (count > (best?.count ?? 0)) best = { day: DAY_NAMES[d], hour: hourName(h), count } }))
  return best
}

export function WhenChart({ grid }: { grid: number[][] }) {
  const [on, setOn] = useState<{ d: number; h: number } | null>(null)
  const max = Math.max(...grid.flat(), 1)
  const best = busiest(grid)
  return (
    <div className={CHART_COLOR}>
      <p className="text-xs text-app-muted h-5" aria-live="polite">
        {on ? <><span className="font-bold text-theme">{posts(grid[on.d][on.h])}</span> {DAY_NAMES[on.d]}, {hourName(on.h)}</>
          : best ? <>Most often <span className="font-bold text-theme">{best.day}, {best.hour}</span></> : null}
      </p>
      <div className="grid gap-0.5 mt-1 items-center" style={{ gridTemplateColumns: '2rem repeat(24, minmax(0, 1fr))' }}
        role="img" aria-label={best ? `When your posts go out. Most often ${best.day} at ${best.hour}, ${posts(best.count)}.` : 'When your posts go out'} onPointerLeave={() => setOn(null)}>
        {grid.map((row, d) => [
          <span key={d} className="text-[11px] text-app-faint">{DAY_NAMES[d]}</span>,
          ...row.map((count, h) => (
            <div key={`${d}-${h}`} className="h-5 rounded-[3px] bg-app-raised" onPointerEnter={() => setOn({ d, h })} onPointerDown={() => setOn({ d, h })}>
              {count > 0 && <div className="h-full rounded-[3px] bg-[var(--chart)]" style={{ opacity: 0.25 + 0.75 * (count / max) }} />}
            </div>
          )),
        ])}
        <span />
        {[0, 6, 12, 18].map(h => <span key={h} className="text-[11px] text-app-faint whitespace-nowrap" style={{ gridColumn: 'span 6' }}>{hourName(h)}</span>)}
      </div>
    </div>
  )
}

export function PlatformBars({ rows, name }: { rows: { platform: string; count: number }[]; name: (id: string) => React.ReactNode }) {
  const max = Math.max(...rows.map(r => r.count), 1)
  return (
    <ul className={`${CHART_COLOR} space-y-2.5`}>
      {rows.map(r => (
        <li key={r.platform} className="flex items-center gap-3 text-sm">
          <span className="w-28 flex-shrink-0 flex items-center gap-2 min-w-0">{name(r.platform)}</span>
          <span className="flex-1 min-w-0 flex items-center gap-2">
            <span className="h-3 rounded-r bg-[var(--chart)]" style={{ width: `max(3px, ${(r.count / max) * 88}%)` }} />
            <span className="text-xs text-app-muted tabular-nums">{r.count.toLocaleString('en-US')}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}
