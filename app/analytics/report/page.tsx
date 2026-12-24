'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Printer } from 'lucide-react'
import { monthName } from '@/components/ClientReportButton'
import { platformDisplayName } from '@/lib/connected-platforms'
import { engagementLine, type PlatformSummary, type ReportRow } from '@/lib/client-report'

// One month of a workspace's posts on white paper, for the browser's own
// "Save as PDF". No PDF library: the page is the document.
type Report = { workspace: string; month: string; by_platform: PlatformSummary[]; posts: ReportRow[] }

const names = (ids: string[]) => ids.map(platformDisplayName).join(', ')
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')

export default function ReportPage() {
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    fetch(`/api/reports/monthly?${new URLSearchParams({ workspace: q.get('workspace') ?? '', month: q.get('month') ?? '', format: 'page' })}`)
      .then(async res => {
        const data = await res.json().catch(() => null)
        if (!res.ok || !data) { setError(data?.error ?? 'Could not make the report. Try again.'); return }
        setReport(data)
        // The browser offers the page's title as the file name.
        document.title = `${data.workspace}, ${monthName(data.month)}`
      })
      .catch(() => setError('Could not make the report. Check your connection and try again.'))
  }, [])

  const total = (key: 'sent' | 'failed' | 'likes' | 'reposts' | 'replies') => report?.by_platform.reduce((n, r) => n + r[key], 0) ?? 0
  const measured = !!report?.by_platform.some(r => r.measured)
  const n = (on: boolean, v: number) => (on ? v.toLocaleString('en-US') : '')

  return (
    <div className="min-h-dvh bg-theme print:bg-white">
      <style>{`@page { margin: 14mm } @media print { #app-widgets, .cookie-banner, nextjs-portal { display: none !important } html, body { background: #fff !important } }`}</style>

      <div className="print:hidden max-w-4xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/analytics" className="text-sm font-bold min-h-[44px] inline-flex items-center gap-1.5"><ArrowLeft size={15} strokeWidth={2} />Analytics</Link>
        {report && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-app-muted">In the print window, pick Save as PDF.</span>
            <button type="button" onClick={() => window.print()} className="min-h-[44px] px-5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-sm font-bold inline-flex items-center gap-2"><Printer size={15} strokeWidth={2} />Save as PDF</button>
          </div>
        )}
      </div>

      <main className="max-w-4xl mx-auto px-4 pb-12 print:p-0 print:max-w-none">
        {error ? (
          <div role="alert" className="bg-surface border border-theme rounded-2xl px-4 py-10 text-center text-sm">
            <p className="font-bold">{error}</p>
            <Link href="/settings?tab=Plan" className="mt-3 inline-flex items-center min-h-[44px] font-bold underline underline-offset-4">See plans</Link>
          </div>
        ) : !report ? (
          <div className="h-96 rounded-2xl bg-app-raised animate-pulse" aria-busy="true" aria-label="Making the report" />
        ) : (
          <article className="bg-white text-[#1F1B18] rounded-2xl border border-theme p-6 md:p-10 print:border-0 print:rounded-none print:p-0">
            <header className="border-b-2 border-[#1F1B18] pb-4">
              <h1 className="text-3xl font-extrabold tracking-tight">{report.workspace}</h1>
              <p className="text-sm text-[#6E645C] mt-1">Social posts, {monthName(report.month)}</p>
            </header>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6">
              {([['Posts', report.posts.length, true], ['Likes', total('likes'), measured], ['Reposts', total('reposts'), measured], ['Replies', total('replies'), measured]] as const).map(([label, v, on]) => (
                <div key={label}><dt className="text-xs text-[#6E645C]">{label}</dt><dd className="text-3xl font-extrabold tracking-tight tabular-nums">{on ? v.toLocaleString('en-US') : 'n/a'}</dd></div>
              ))}
            </dl>

            <h2 className="text-sm font-extrabold mb-2">By platform</h2>
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-[#6E645C] border-b border-[#DDD7D1]">
                  <th className="py-2 pr-3 font-semibold">Platform</th>
                  {['Sent', 'Failed', 'Likes', 'Reposts', 'Replies'].map(h => <th key={h} className="py-2 px-2 font-semibold text-right">{h}</th>)}
                </tr></thead>
                <tbody>{report.by_platform.map(r => (
                  <tr key={r.platform} className="border-b border-[#EDE9E5]">
                    <td className="py-2 pr-3 font-semibold">{platformDisplayName(r.platform)}</td>
                    {[n(true, r.sent), n(true, r.failed), n(r.measured, r.likes), n(r.measured, r.reposts), n(r.measured, r.replies)].map((v, i) => <td key={i} className="py-2 px-2 text-right tabular-nums">{v}</td>)}
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <p className="text-xs text-[#6E645C] mt-2">Likes, reposts and replies are read from Bluesky and Mastodon. A blank means the platform doesn’t share them with us.</p>

            <h2 className="text-sm font-extrabold mt-8 mb-1">Every post</h2>
            {report.posts.length === 0 && <p className="text-sm text-[#6E645C]">Nothing went out this month.</p>}
            <ol>
              {report.posts.map(p => (
                <li key={p.id} className="py-3 border-b border-[#EDE9E5] break-inside-avoid">
                  <p className="text-xs text-[#6E645C]">
                    {when(p.at)}{p.sent.length > 0 && <> · {names(p.sent)}</>}{p.failed.length > 0 && <> · did not reach {names(p.failed)}</>}
                    {p.engagement && <> · {engagementLine(p.engagement)}</>}
                  </p>
                  <p className="text-sm mt-1 break-words">{p.text || 'No text'}</p>
                </li>
              ))}
            </ol>
            <footer className="text-xs text-[#6E645C] pt-4">Made with SocialMate</footer>
          </article>
        )}
      </main>
    </div>
  )
}
