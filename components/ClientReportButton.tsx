'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Download, FileText, Lock } from 'lucide-react'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { realWorkspaceId } from '@/lib/team-workspaces'

// A month of the active workspace's posts (/api/reports/monthly): a CSV on
// every plan, and on Agency a page that saves as a PDF.
function monthKey(offset: number): string {
  const d = new Date()
  const u = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - offset, 1))
  return u.toISOString().slice(0, 7)
}

export const monthName = (key: string) =>
  new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const button = 'min-h-[44px] md:min-h-[36px] px-3 rounded-xl border border-theme bg-surface text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap'

export default function ClientReportButton() {
  const { activeWorkspace, plan } = useWorkspace()
  const [month, setMonth] = useState(monthKey(0))
  const [asked, setAsked] = useState(false)
  const wsId = realWorkspaceId(activeWorkspace?.id)
  if (!wsId) return null
  const months = [0, 1, 2, 3, 4, 5].map(monthKey)
  const query = `workspace=${encodeURIComponent(wsId)}&month=${month}`
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Report month" value={month} onChange={e => setMonth(e.target.value)} className={`${button} font-semibold`}>
        {months.map(m => <option key={m} value={m}>{monthName(m)}</option>)}
      </select>
      {plan === 'agency'
        ? <Link href={`/analytics/report?${query}`} className={button}><FileText size={13} strokeWidth={2} />PDF report</Link>
        : <button type="button" onClick={() => setAsked(a => !a)} aria-expanded={asked} className={button}><Lock size={12} strokeWidth={2} />PDF report</button>}
      <a href={`/api/reports/monthly?${query}`} className={button}><Download size={13} strokeWidth={2} />Spreadsheet</a>
      {asked && plan !== 'agency' && (
        <p role="status" className="w-full text-xs text-app-muted">
          A PDF to hand a client comes with Agency. The spreadsheet is on your plan. <Link href="/settings?tab=Plan" className="font-bold underline underline-offset-4 text-theme">See plans</Link>
        </p>
      )}
    </div>
  )
}
