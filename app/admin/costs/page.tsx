'use client'
import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, RefreshCw } from 'lucide-react'
import PageHeader from '@/components/admin/PageHeader'
import type { Allowance } from '@/lib/allowances'
import type { AiSpend } from '@/lib/ai-usage'

type Row = Allowance & { percent: number | null; text: string | null }
type Costs = {
  readAt: string; allowances: Row[]; ai: AiSpend[]; refunds: { times: number; credits: number }
  paid: { costs: { name: string; price: string; note: string | null }[]; monthly: number } | null
  fees: { taken: number; fees: number } | null
}

const whole = new Intl.NumberFormat('en-US')
const dollars = (n: number) => (n > 0 && n < 0.01 ? 'under a cent' : `$${n.toFixed(2)}`)
const levelClass = (percent: number) => (percent >= 90 ? 'is-red' : percent >= 75 ? 'is-amber' : 'is-cyan')

/** The numbers no key of ours can read. Each is on the company's own page. */
const ELSEWHERE = [
  { name: 'Railway', href: 'https://railway.com/workspace/usage', what: 'What is left of the trial, then of $5 a month' },
  { name: 'Supabase', href: 'https://supabase.com/dashboard', what: 'Organization, Usage: traffic out (5 GB a month) and logs (1 GB)' },
  { name: 'Inngest', href: 'https://app.inngest.com', what: 'Billing: the exact number of runs' },
  { name: 'Google AI Studio', href: 'https://aistudio.google.com/rate-limit', what: 'Requests left on the free tier' },
  { name: 'X', href: 'https://console.x.com', what: 'Credits left, and the monthly spending limit' },
]

export default function AdminCostsPage() {
  const [costs, setCosts] = useState<Costs | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)

  const read = useCallback(async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/admin/costs', { cache: 'no-store' })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? `The server answered ${res.status}`)
      setCosts(body)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the costs.')
    }
    setBusy(false)
  }, [])
  useEffect(() => { void read() }, [read])

  const rows = [...(costs?.allowances ?? [])].sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1))
  const total = costs?.ai.reduce((sum, a) => sum + a.dollars, 0) ?? 0

  return (
    <div>
      <PageHeader sub="What is left of each free allowance. You get an email at 50, 75, 90 and 100%, and a week before a price changes or a year is charged.">
        <button className="cmd-btn" disabled={busy} onClick={() => void read()}>
          <RefreshCw size={14} className={busy ? 'cmd-turning' : ''} /> {busy ? 'Reading' : 'Refresh'}
        </button>
      </PageHeader>

      {error && <p className="cmd-note is-bad mb-4" role="alert">{error}</p>}
      {!costs && !error && <p className="cmd-note">Reading every allowance. This takes a few seconds…</p>}

      {costs && (
        <div className="cmd-bridge">
          <section className="cmd-panel" aria-labelledby="allowances">
            <div className="cmd-panel-head"><h2 id="allowances">Allowances</h2></div>
            <ul className="cmd-meters">
              {rows.map(a => (
                <li key={a.id}>
                  <div className="cmd-meter-top">
                    <b>{a.name}</b>
                    <span>{a.text ?? 'No number yet'}</span>
                    <em className={a.percent === null ? '' : levelClass(a.percent)}>{a.percent === null ? '?' : `${Math.floor(a.percent)}%`}</em>
                  </div>
                  <div className="cmd-meter" role="img" aria-label={a.percent === null ? `${a.name} has no number yet` : `${a.name}: ${Math.floor(a.percent)}% used`}>
                    <i className={levelClass(a.percent ?? 0)} style={{ width: `${Math.min(100, a.percent ?? 0)}%` }} />
                  </div>
                  <p>At the end of it: {a.ends}</p>
                  <p className="cmd-meter-from">{a.from}.</p>
                </li>
              ))}
            </ul>
          </section>

          <section className="cmd-panel" aria-labelledby="paid">
            <div className="cmd-panel-head">
              <h2 id="paid">Paid for</h2>
              {costs.paid && <span className="cmd-note">{dollars(costs.paid.monthly)} a month in all</span>}
            </div>
            {costs.paid ? (
              <ul className="cmd-paid">
                {costs.paid.costs.map(c => (
                  <li key={c.name}><b>{c.name}</b><span>{c.price}</span>{c.note && <p>{c.note}</p>}</li>
                ))}
              </ul>
            ) : (
              <p className="cmd-note">No list yet. scripts/paid-costs.mjs writes it.</p>
            )}
            <p className="cmd-note mt-3">
              {costs.fees === null ? 'Stripe could not be asked about its fees just now.'
                : `Stripe kept ${dollars(costs.fees.fees)} of the ${dollars(costs.fees.taken)} it took in this month.`}
            </p>
          </section>

          <section className="cmd-panel" aria-labelledby="ai">
            <div className="cmd-panel-head">
              <h2 id="ai">AI this month</h2>
              <span className="cmd-note">{dollars(total)} at Google&rsquo;s paid prices</span>
            </div>
            <p className="cmd-note mb-3">
              Nothing is billed while the key is on the free tier. This is what the same calls would cost on the paid one.
              {costs.refunds.times > 0 && ` ${whole.format(costs.refunds.credits)} credits were given back after ${whole.format(costs.refunds.times)} failed runs.`}
            </p>
            {costs.ai.length === 0 ? (
              <p className="cmd-note">No AI calls recorded yet this month. Counting began on Dec 25, 2026.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-theme text-xs text-gray-400">
                      <th className="text-left py-2 pr-4 font-semibold">For</th>
                      {['Calls', 'No answer', 'Tokens read', 'Tokens written', 'Paid price'].map(h => <th key={h} className="text-right py-2 pl-4 font-semibold whitespace-nowrap">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {costs.ai.map(a => (
                      <tr key={a.feature} className="border-b border-theme last:border-0">
                        <td className="py-2.5 pr-4 text-gray-900 dark:text-gray-100">{a.feature}</td>
                        {[whole.format(a.calls), whole.format(a.failed), whole.format(a.in), whole.format(a.out), dollars(a.dollars)].map((v, i) => (
                          <td key={i} className="py-2.5 pl-4 text-right whitespace-nowrap text-gray-700 dark:text-gray-300">{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="cmd-panel" aria-labelledby="elsewhere">
            <div className="cmd-panel-head"><h2 id="elsewhere">Read these on their own pages</h2></div>
            <ul className="cmd-elsewhere">
              {ELSEWHERE.map(e => (
                <li key={e.name}>
                  <a href={e.href} target="_blank" rel="noopener noreferrer"><b>{e.name}</b><span>{e.what}</span><ArrowUpRight size={15} aria-hidden="true" /></a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
