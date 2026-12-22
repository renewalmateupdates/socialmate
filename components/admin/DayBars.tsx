'use client'
import { useState } from 'react'

const short = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** One series, one bar a day. Two of these stacked share their dates, so neither needs a second axis. */
export default function DayBars({ title, rows, tone, dates = false }: {
  title: string; rows: { day: string; value: number }[]; tone: 'cyan' | 'jade'; dates?: boolean
}) {
  const [on, setOn] = useState<number | null>(null)
  const max = Math.max(1, ...rows.map(r => r.value))
  const total = rows.reduce((n, r) => n + r.value, 0)
  const shown = on === null ? null : rows[on]
  return (
    <figure className="cmd-bars">
      <figcaption>
        <span>{title}</span>
        <b>{shown ? shown.value : total}</b>
        <em>{shown ? `${short(shown.day)}${on === rows.length - 1 ? ', so far today' : ''}` : `in ${rows.length} days`}</em>
      </figcaption>
      <ul onMouseLeave={() => setOn(null)}>
        {rows.map((r, i) => (
          <li key={r.day}>
            <button type="button" aria-label={`${short(r.day)}: ${r.value}`} className={on === i ? 'is-on' : ''}
              onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)}>
              <i className={`is-${tone}`} style={{ height: r.value ? `${Math.max((r.value / max) * 100, 4)}%` : '1px' }} />
            </button>
          </li>
        ))}
      </ul>
      {dates && rows.length > 0 && <div className="cmd-bars-x"><span>{short(rows[0].day)}</span><span>Today</span></div>}
    </figure>
  )
}
