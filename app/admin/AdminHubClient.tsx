'use client'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, Check, RefreshCw } from 'lucide-react'
import { useSignals } from '@/components/admin/AdminShell'
import Reactor from '@/components/admin/Reactor'
import DayBars from '@/components/admin/DayBars'

/**
 * The Bridge: the first screen of the command center. Three questions, in
 * order: is anything wrong or waiting, is it growing, and where do people stop.
 * Each panel loads and fails on its own, and a failure says so.
 */

type Pulse = {
  generatedAt: string
  totals: { customers: number; connected: number; published: number; paying: number }
  days: { day: string; signups: number; posts: number }[]
  leak: { days: number; stages: { name: string; people: number; lost: number; lostPct: number }[]; worst: string | null }
  feed: { at: string; userId: string; email: string; did: string; bad: boolean; detail: string | null }[]
}
type Money = {
  days: number; totalCents: number
  sources: { name: string; status: 'ok' | 'not_connected' | 'error'; detail?: string }[]
  stripe: { mrrCents: number; activeSubscriptions: number; failedPayments: { blocked: boolean }[]; webhookFailures: { total: number } } | null
  socialmate: { newSignups: number; publishFailures: { failed: number; partial: number; topErrors: { platform: string; reason: string; posts: number }[] } } | null
}

const usd = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`
const ago = (iso: string, now: number) => {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
  return m < 1 ? 'now' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`
}
async function load<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: 'no-store' })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || j.error) throw new Error(j.error ?? `HTTP ${r.status}`)
  return j as T
}

function Panel({ title, href, action, className = '', children }: { title: string; href?: string; action?: string; className?: string; children: ReactNode }) {
  return (
    <section className={`cmd-panel ${className}`}>
      <div className="cmd-panel-head">
        <h2>{title}</h2>
        {href && <Link href={href} prefetch={false}>{action ?? 'Open'} <ArrowRight size={13} /></Link>}
      </div>
      {children}
    </section>
  )
}
const Wait = ({ error, what }: { error: string | null; what: string }) =>
  <p className={error ? 'cmd-note is-bad' : 'cmd-note'}>{error ? `${what} did not load: ${error}` : `Reading ${what.toLowerCase()}…`}</p>

export default function AdminHubClient() {
  const { signals, error: signalError, refresh } = useSignals()
  const [pulse, setPulse] = useState<Pulse | null>(null)
  const [money, setMoney] = useState<Money | null>(null)
  const [pulseError, setPulseError] = useState<string | null>(null)
  const [moneyError, setMoneyError] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const [now, setNow] = useState(0)

  const read = useCallback(async () => {
    setBusy(true)
    const [p, m] = await Promise.allSettled([load<Pulse>('/api/admin/pulse'), load<Money>('/api/admin/hq?days=7')])
    if (p.status === 'fulfilled') { setPulse(p.value); setPulseError(null) } else setPulseError((p.reason as Error).message)
    if (m.status === 'fulfilled') { setMoney(m.value); setMoneyError(null) } else setMoneyError((m.reason as Error).message)
    setNow(Date.now())
    setBusy(false)
  }, [])
  useEffect(() => { void read() }, [read])

  const t = pulse?.totals
  const waiting = signals?.waiting.filter(w => w.count > 0) ?? []
  const badPayments = money?.stripe?.failedPayments.filter(p => !p.blocked).length ?? 0
  const webhooks = money?.stripe?.webhookFailures.total ?? 0
  const deadSources = money?.sources.filter(s => s.status === 'error') ?? []
  const alerts: { text: string; href: string | null; bad: boolean; count: number }[] = [
    ...(signals && signals.failed24h > 0 ? [{ text: 'Posts that failed today', href: '/admin/failure-log', bad: true, count: signals.failed24h }] : []),
    ...(signals?.lateJobs ?? []).map(j => ({ text: `${j.label} has not run${j.lastRan ? ` since ${new Date(j.lastRan).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}`, href: null, bad: true, count: 1 })),
    ...(badPayments ? [{ text: 'Failed payments this week', href: '/admin/hq', bad: true, count: badPayments }] : []),
    ...(webhooks ? [{ text: 'Stripe webhooks missed', href: '/admin/hq', bad: true, count: webhooks }] : []),
    ...deadSources.map(s => ({ text: `${s.name} did not answer`, href: '/admin/hq', bad: true, count: 1 })),
    ...waiting.map(w => ({ text: w.label, href: w.href, bad: false, count: w.count })),
  ]

  return (
    <div className="cmd-bridge">
      <div className="cmd-bridge-top">
        <div>
          <p className="cmd-kicker">Command center</p>
          <h1 className="cmd-title">Bridge</h1>
        </div>
        <button className="cmd-btn" disabled={busy} onClick={() => { refresh(); void read() }}>
          <RefreshCw size={14} className={busy ? 'cmd-turning' : ''} /> {busy ? 'Reading' : 'Refresh'}
        </button>
      </div>

      <div className="cmd-deck">
        <div className="cmd-stack">
          <Panel title="Money" href="/admin/hq" action="HQ">
            {money ? (
              <dl className="cmd-stats">
                <div><dt>Monthly recurring</dt><dd className="is-amber">{money.stripe ? usd(money.stripe.mrrCents) : '—'}</dd><p>{money.stripe ? `${money.stripe.activeSubscriptions} renewing` : 'Stripe did not load'}</p></div>
                <div><dt>In, last 7 days</dt><dd>{usd(money.totalCents)}</dd><p>every venture, after refunds</p></div>
              </dl>
            ) : <Wait error={moneyError} what="Money" />}
          </Panel>
          <Panel title="Last 14 days" href="/admin/funnel" action="Funnel">
            {pulse ? (
              <>
                <DayBars title="Signups" tone="cyan" rows={pulse.days.map(d => ({ day: d.day, value: d.signups }))} />
                <DayBars title="Customer posts" tone="jade" dates rows={pulse.days.map(d => ({ day: d.day, value: d.posts }))} />
              </>
            ) : <Wait error={pulseError} what="Activity" />}
          </Panel>
        </div>

        <section className="cmd-panel cmd-core" aria-label="Customers">
          <Reactor total={t?.customers ?? null} rings={[
            { label: 'Connected an account', value: t?.connected ?? 0, tone: 'cyan' },
            { label: 'Published a post', value: t?.published ?? 0, tone: 'jade' },
            { label: 'On a paid plan', value: t?.paying ?? 0, tone: 'amber' },
          ]} />
          {pulseError && <Wait error={pulseError} what="Customers" />}
        </section>

        <Panel title="Needs you" className="cmd-needs">
          {!signals ? <Wait error={signalError} what="Signals" /> : alerts.length === 0 ? (
            <p className="cmd-clear"><Check size={18} /> {money ? 'Nothing is waiting and nothing is broken.' : moneyError ? 'Nothing is waiting. Payments could not be checked.' : 'Nothing is waiting. Checking payments…'}</p>
          ) : (
            <ul className="cmd-alerts">
              {alerts.map(a => {
                const body = <><b>{a.count}</b><span>{a.text}</span>{a.href && <ArrowRight size={14} />}</>
                return <li key={a.text} className={a.bad ? 'is-bad' : ''}>{a.href ? <Link href={a.href} prefetch={false}>{body}</Link> : <div>{body}</div>}</li>
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title={`Leak detector: who signed up in the last ${pulse?.leak.days ?? 30} days`} href="/admin/funnel" action="Full funnel">
        {pulse ? (
          <ol className="cmd-leak">
            {pulse.leak.stages.map((s, i) => {
              const first = pulse.leak.stages[0].people
              const worst = s.name === pulse.leak.worst
              return (
                <li key={s.name} className={worst ? 'is-worst' : ''}>
                  <span>{s.name}</span>
                  <b>{s.people}</b>
                  <div className="cmd-leak-bar"><i style={{ width: `${first ? (s.people / first) * 100 : 0}%` }} /></div>
                  <p>{i === 0 ? 'everyone' : s.lost === 0 ? 'nobody lost here' : `${s.lost} stopped before this (${s.lostPct}%)`}{worst && <em>Biggest leak</em>}</p>
                </li>
              )
            })}
          </ol>
        ) : <Wait error={pulseError} what="Signups" />}
      </Panel>

      <div className="cmd-two">
        <Panel title="Live feed" href="/admin/users" action="Users">
          {!pulse ? <Wait error={pulseError} what="Activity" /> : pulse.feed.length === 0 ? <p className="cmd-note">No activity in 30 days.</p> : (
            <ul className="cmd-feed">
              {pulse.feed.map((f, i) => (
                <li key={`${f.at}-${i}`} className={f.bad ? 'is-bad' : ''}>
                  <Link href={`/admin/users/${f.userId}`} prefetch={false}>
                    <time dateTime={f.at}>{ago(f.at, now)}</time>
                    <span><b>{f.email}</b> {f.did}{f.detail ? ` ${f.did === 'connected' || f.did === 'could not connect' ? '' : 'on '}${f.detail}` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="What broke this week" href="/admin/failure-log" action="Failure log">
          {!money ? <Wait error={moneyError} what="Failures" /> : !money.socialmate ? <p className="cmd-note is-bad">The database did not answer.</p>
            : money.socialmate.publishFailures.topErrors.length === 0 ? <p className="cmd-clear"><Check size={18} /> No customer post failed in 7 days.</p> : (
            <ul className="cmd-broke">
              {money.socialmate.publishFailures.topErrors.map(e => (
                <li key={`${e.platform}${e.reason}`}><b>{e.posts}</b><div><span>{e.platform}</span><p>{e.reason}</p></div></li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
