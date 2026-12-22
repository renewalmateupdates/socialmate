'use client'

export interface Ring { label: string; value: number; tone: 'cyan' | 'jade' | 'amber' }

const arc = (r: number) => 2 * Math.PI * r

/**
 * The arc reactor: each ring is a share of every customer, largest outside.
 * The turning parts are decoration; the rings, and the list beside them, are data.
 */
export default function Reactor({ total, rings }: { total: number | null; rings: Ring[] }) {
  const pct = (v: number) => (total ? (v / total) * 100 : 0)
  const label = total === null ? 'Loading customer totals'
    : `${total} customers. ${rings.map(r => `${r.label} ${r.value}, ${pct(r.value).toFixed(1)} percent`).join('. ')}`
  return (
    <div className="cmd-reactor">
      <svg viewBox="0 0 320 320" role="img" aria-label={label}>
        <defs>
          <radialGradient id="cmdCore">
            <stop offset="0%" stopColor="#5CE1FF" stopOpacity=".34" />
            <stop offset="55%" stopColor="#1FA6CC" stopOpacity=".12" />
            <stop offset="100%" stopColor="#1FA6CC" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="160" cy="160" r="150" fill="url(#cmdCore)" className="cmd-breathe" />
        <circle cx="160" cy="160" r="152" className="cmd-r-ticks cmd-spin" />
        <circle cx="160" cy="160" r="142" className="cmd-r-dash cmd-spin-back" />
        {rings.map((ring, i) => {
          const r = 126 - i * 18
          const len = arc(r)
          // Any real value stays visible: one paying customer in 380 is a sliver, not nothing.
          const on = ring.value > 0 ? Math.max((pct(ring.value) / 100) * len, 5) : 0
          return (
            <g key={ring.label} transform="rotate(-90 160 160)">
              <circle cx="160" cy="160" r={r} className="cmd-r-track" />
              <circle cx="160" cy="160" r={r} className={`cmd-r-arc is-${ring.tone}`} strokeDasharray={`${on} ${len}`} />
            </g>
          )
        })}
        <circle cx="160" cy="160" r="70" className="cmd-r-inner" />
        <text x="160" y="166" textAnchor="middle" className="cmd-r-num">{total === null ? '···' : total.toLocaleString()}</text>
        <text x="160" y="190" textAnchor="middle" className="cmd-r-cap">CUSTOMERS</text>
      </svg>
      <ul>
        {rings.map(r => (
          <li key={r.label}>
            <i className={`is-${r.tone}`} />
            <span>{r.label}</span>
            <b>{total === null ? '—' : r.value.toLocaleString()}</b>
            <em>{total === null ? '' : `${pct(r.value).toFixed(1)}%`}</em>
          </li>
        ))}
      </ul>
    </div>
  )
}
