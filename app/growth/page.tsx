'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { GROWTH_CHANNELS, trackedLink } from '@/lib/growth-partners'

/**
 * The growth partner's page: their tracked links, and the trial's numbers
 * against its targets. Counts only, from /api/growth.
 */

type Summary = {
  signups: number; connected: number; readyFor24h: number; firstPost24h: number; publishedEver: number
  bySource: { source: string; signups: number; connected: number; publishedEver: number }[]
  byDay: { day: string; signups: number }[]
}
type Partner = { code: string; since: string | null; email?: string; summary: Summary }
type Data = { admin: boolean; kpis: { signups: number; connectRate: number; firstPost24hRate: number }; partners: Partner[] }

const PAGES = [
  { path: '/', label: 'Homepage' },
  { path: '/for/tiktok-creators', label: 'TikTok creators' },
  { path: '/pricing', label: 'Pricing' },
  { path: '/for', label: 'All audiences' },
  { path: '/tools', label: 'Free tools' },
]

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '–')

function Kpi({ label, value, target, met, note }: { label: string; value: string; target: string; met: boolean; note: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 min-w-0">
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 text-3xl font-bold text-gray-900 dark:text-white">{value}</div>
      <div className={`mt-1 text-sm font-medium ${met ? 'text-green-600 dark:text-green-400' : 'text-gray-500'}`}>
        Target {target}{met ? ', met' : ''}
      </div>
      <div className="mt-1 text-xs text-gray-500">{note}</div>
    </div>
  )
}

function LinkBuilder({ code }: { code: string }) {
  const [channel, setChannel] = useState<string>('reddit')
  const [page, setPage] = useState('/')
  const [copied, setCopied] = useState(false)
  const origin = typeof window === 'undefined' ? 'https://socialmate.studio' : window.location.origin
  const link = useMemo(() => trackedLink(origin, page, code, channel), [origin, page, code, channel])
  return (
    <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4">
      <h2 className="font-semibold text-gray-900 dark:text-white">Your tracked link</h2>
      <p className="mt-1 text-sm text-gray-500">Pick where you will post it. Every signup through it counts toward your numbers below.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-gray-700 dark:text-gray-300">Channel
          <select value={channel} onChange={e => setChannel(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent p-2">
            {GROWTH_CHANNELS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="text-sm text-gray-700 dark:text-gray-300">Page it opens
          <select value={page} onChange={e => setPage(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-transparent p-2">
            {PAGES.map(p => <option key={p.path} value={p.path}>{p.label}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <code className="min-w-0 flex-1 break-all rounded-lg bg-gray-100 dark:bg-gray-800 p-2 text-xs">{link}</code>
        <button
          onClick={() => { navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }) }}
          className="min-h-11 rounded-lg bg-amber-500 px-4 font-semibold text-black hover:bg-amber-400"
        >{copied ? 'Copied' : 'Copy'}</button>
      </div>
    </div>
  )
}

function PartnerView({ p, kpis, admin }: { p: Partner; kpis: Data['kpis']; admin: boolean }) {
  const s = p.summary
  return (
    <section className="space-y-4">
      {admin && <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{p.code} <span className="text-sm font-normal text-gray-500">{p.email}</span></h2>}
      <p className="text-sm text-gray-500">{p.since ? `Counting signups from ${p.since}.` : 'Counting every signup through your links.'} Numbers update when you reload.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Signups" value={String(s.signups)} target={String(kpis.signups)} met={s.signups >= kpis.signups} note="Through your links" />
        <Kpi label="Connected an account" value={pct(s.connected, s.signups)} target={`${Math.round(kpis.connectRate * 100)}%`} met={!!s.signups && s.connected / s.signups >= kpis.connectRate} note={`${s.connected} of ${s.signups}`} />
        <Kpi label="First post within 24 h" value={pct(s.firstPost24h, s.readyFor24h)} target={`${Math.round(kpis.firstPost24hRate * 100)}%`} met={!!s.readyFor24h && s.firstPost24h / s.readyFor24h >= kpis.firstPost24hRate} note={`${s.firstPost24h} of ${s.readyFor24h} signups at least a day old`} />
      </div>
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4 overflow-x-auto">
        <h3 className="font-semibold text-gray-900 dark:text-white">By channel</h3>
        {s.bySource.length === 0 ? <p className="mt-2 text-sm text-gray-500">No signups through your links yet.</p> : (
          <table className="mt-2 w-full text-sm">
            <thead><tr className="text-left text-gray-500"><th className="py-1">Channel</th><th>Signups</th><th>Connected</th><th>Ever posted</th></tr></thead>
            <tbody>{s.bySource.map(r => (
              <tr key={r.source} className="border-t border-gray-100 dark:border-gray-800"><td className="py-1">{r.source}</td><td>{r.signups}</td><td>{r.connected}</td><td>{r.publishedEver}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
      {s.byDay.length > 0 && (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-4">
          <h3 className="font-semibold text-gray-900 dark:text-white">By day</h3>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-3">{s.byDay.map(d => <li key={d.day}>{d.day}: {d.signups}</li>)}</ul>
        </div>
      )}
      <LinkBuilder code={p.code} />
    </section>
  )
}

export default function GrowthPage() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    fetch('/api/growth').then(async r => {
      const j = await r.json().catch(() => ({}))
      if (!r.ok) setError(j.error ?? 'Could not load this page.')
      else setData(j)
    }).catch(() => setError('Network error. Reload to try again.'))
  }, [])
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 min-w-0">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Growth partner</h1>
      <p className="mt-1 text-sm text-gray-500">Your tracked links and how the people they bring in are doing. Only counts are shown; nobody's name or email.</p>
      <div className="mt-6 space-y-10">
        {error && <p className="rounded-xl border border-red-300 p-4 text-sm text-red-600">{error} <Link href="/dashboard" className="underline">Back to the dashboard</Link></p>}
        {!data && !error && <p className="text-sm text-gray-500">Loading your numbers…</p>}
        {data && data.partners.length === 0 && <p className="text-sm text-gray-500">No growth partners are set up yet (GROWTH_PARTNERS).</p>}
        {data?.partners.map(p => <PartnerView key={p.code} p={p} kpis={data.kpis} admin={data.admin} />)}
      </div>
    </main>
  )
}
