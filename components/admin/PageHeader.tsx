'use client'
import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { screenFor } from './nav'

/** The one header every admin screen uses. */
export default function PageHeader({ title, sub, children }: { title?: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  const { group, screen } = screenFor(usePathname() ?? '/admin')
  const Icon = screen.icon
  return (
    <header className="cmd-head">
      <span className="cmd-head-icon" aria-hidden="true"><Icon size={20} strokeWidth={1.6} /></span>
      <div className="min-w-0 flex-1">
        <p className="cmd-kicker">{group}{title ? ` / ${screen.label}` : ''}</p>
        <h1 className="cmd-title">{title ?? screen.label}</h1>
        <p className="cmd-sub">{sub ?? screen.sub}</p>
      </div>
      {children && <div className="cmd-head-actions">{children}</div>}
    </header>
  )
}
