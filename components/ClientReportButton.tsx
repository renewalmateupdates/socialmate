'use client'
import { useState } from 'react'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { realWorkspaceId } from '@/lib/team-workspaces'

// Downloads a month of the active workspace's posts as a CSV report
// (/api/reports/monthly): sent and failed per platform, then every post.
function monthKey(offset: number): string {
  const d = new Date()
  const u = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - offset, 1))
  return u.toISOString().slice(0, 7)
}

export default function ClientReportButton() {
  const { activeWorkspace } = useWorkspace()
  const [month, setMonth] = useState(monthKey(0))
  const wsId = realWorkspaceId(activeWorkspace?.id)
  if (!wsId) return null
  const months = [0, 1, 2, 3, 4, 5].map(monthKey)
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <select
        aria-label="Report month"
        value={month}
        onChange={e => setMonth(e.target.value)}
        style={{ background: '#161616', color: '#e5e7eb', border: '1px solid #1f1f1f', borderRadius: 20, padding: '5px 10px', fontSize: 12 }}
      >
        {months.map(m => <option key={m} value={m}>{m}</option>)}
      </select>
      <a
        href={`/api/reports/monthly?workspace=${encodeURIComponent(wsId)}&month=${month}`}
        style={{ padding: '5px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700, background: '#F59E0B', color: '#000', textDecoration: 'none', minHeight: 28, display: 'inline-flex', alignItems: 'center' }}
      >
        Download report (CSV)
      </a>
    </div>
  )
}
