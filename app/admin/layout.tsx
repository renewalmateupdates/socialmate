import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/admin-auth'
import AdminShell from '@/components/admin/AdminShell'
import './command.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Command Center', robots: { index: false, follow: false } }

// One gate and one frame for every admin screen. The API routes still check
// for themselves; this keeps the screens from rendering for anyone else.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  if (!(await requireAdmin())) redirect('/dashboard')
  return <AdminShell>{children}</AdminShell>
}
