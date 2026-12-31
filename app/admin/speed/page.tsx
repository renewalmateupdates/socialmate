'use client'
import { useState } from 'react'
import PageHeader from '@/components/admin/PageHeader'
import { LineChart, Picker, RangeAndRefresh, slotName, useVisits, whole } from '@/components/admin/VisitParts'
import { LINES, gradeOf, type Grade, type SpeedSummary } from '@/lib/visit-summary'
import type { Vital } from '@/lib/visits'

const NAMES: Record<Vital, { title: string; code: string; what: string }> = {
  lcp:  { title: 'Main content shows', code: 'LCP', what: 'The biggest thing on the first screen is there' },
  inp:  { title: 'Answers a tap', code: 'INP', what: 'The slowest response to a tap or a key' },
  cls:  { title: 'Stays still', code: 'CLS', what: 'How much the page jumps around. 0 is best' },
  fcp:  { title: 'First thing shows', code: 'FCP', what: 'The first text or picture' },
  ttfb: { title: 'Server answers', code: 'TTFB', what: 'From the click to the first byte' },
}
const ORDER: Vital[] = ['lcp', 'inp', 'cls', 'fcp', 'ttfb']
const WORD: Record<Grade, string> = { good: 'Good', fair: 'Needs work', poor: 'Poor' }
const say = (k: Vital, n: number | null) => (n === null ? 'None yet' : k === 'cls' ? n.toFixed(2) : n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`)

export default function AdminSpeedPage() {
  const [device, setDevice] = useState('')
  const { days, setDays, data, error, busy, again } = useVisits<{ days: number; speed: SpeedSummary }>(`&show=speed${device ? `&device=${device}` : ''}`)
  const s = data?.speed
  return (
    <div>
      <PageHeader sub="Measured in real visitors' browsers. Each number is what three out of four visits did at least as well as.">
        <Picker label="Device" value={device} onPick={setDevice} options={[{ value: '', label: 'All' }, { value: 'Phone', label: 'Phones' }, { value: 'Computer', label: 'Computers' }]} />
        <RangeAndRefresh days={days} setDays={setDays} busy={busy} again={again} />
      </PageHeader>
      {error && <p className="cmd-note is-bad mb-4" role="alert">{error}</p>}
      {!s && !error && <p className="cmd-note">Reading the speeds…</p>}
      {s && s.visits === 0 && <p className="cmd-note">No page loads measured in this stretch yet. A page is measured when someone leaves it.</p>}

      {s && s.visits > 0 && (
        <div className="cmd-bridge">
          {s.visits < 30 && <p className="cmd-note">Only {s.visits} page {s.visits === 1 ? 'load' : 'loads'} so far. One slow phone can move these a lot until there are more.</p>}
          <ul className="cmd-vitals">
            {ORDER.map(k => {
              const v = s.vitals[k]
              return (
                <li key={k} className="cmd-panel">
                  <div className="cmd-panel-head"><h2>{NAMES[k].title}</h2><abbr>{NAMES[k].code}</abbr></div>
                  <b>{say(k, v.p75)}</b>
                  {v.grade && <em className={`cmd-grade is-${v.grade}`}>{WORD[v.grade]}</em>}
                  <div className="cmd-split" role="img" aria-label={`${v.good}% good, ${100 - v.good - v.poor}% need work, ${v.poor}% poor`}>
                    {v.visits > 0 && <><i className="is-good" style={{ width: `${v.good}%` }} /><i className="is-fair" style={{ width: `${100 - v.good - v.poor}%` }} /><i className="is-poor" style={{ width: `${v.poor}%` }} /></>}
                  </div>
                  <p>{NAMES[k].what}. Good is {say(k, LINES[k][0])} or less.</p>
                </li>
              )
            })}
          </ul>
          <section className="cmd-panel" aria-labelledby="trend">
            <div className="cmd-panel-head"><h2 id="trend">Main content over time</h2><span className="cmd-note">{whole.format(s.visits)} page loads</span></div>
            <LineChart label="Seconds until the main content shows, by day" say={n => say('lcp', n)} top={2500} points={s.series.map(p => ({ name: slotName(p.at, 7), value: p.lcp }))} />
          </section>
          <section className="cmd-panel" aria-labelledby="by-page">
            <div className="cmd-panel-head"><h2 id="by-page">By page</h2><span className="cmd-note">Most visited first</span></div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-theme text-xs text-gray-400">
                  <th className="text-left py-2 pr-4 font-semibold">Page</th>
                  {['Result', 'Loads', 'LCP', 'INP', 'CLS', 'TTFB'].map(h => <th key={h} className="text-right py-2 pl-4 font-semibold whitespace-nowrap">{h}</th>)}
                </tr></thead>
                <tbody>{s.pages.map(p => (
                  <tr key={p.path} className="border-b border-theme last:border-0">
                    <td className="py-2.5 pr-4 text-gray-900 dark:text-gray-100 break-all min-w-[140px]">{p.path}</td>
                    <td className="py-2.5 pl-4 text-right whitespace-nowrap">{p.grade ? <span className={`cmd-grade is-${p.grade}`}>{WORD[p.grade]}</span> : 'None yet'}</td>
                    <td className="py-2.5 pl-4 text-right text-gray-700 dark:text-gray-300">{whole.format(p.visits)}</td>
                    {(['lcp', 'inp', 'cls', 'ttfb'] as const).map(k => (
                      <td key={k} className={`py-2.5 pl-4 text-right whitespace-nowrap ${p[k] !== null && gradeOf(k, p[k]) === 'poor' ? 'cmd-poor' : 'text-gray-700 dark:text-gray-300'}`}>{p[k] === null ? '·' : say(k, p[k])}</td>
                    ))}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
