'use client'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogOut, Menu, Search, X } from 'lucide-react'
import { useVisiblePoll } from '@/hooks/useVisiblePoll'
import { ADMIN_NAV, screenFor } from './nav'
import Clock from './Clock'
import CommandPalette from './CommandPalette'

export interface Signals {
  waiting: { label: string; count: number; href: string | null; note?: string }[]
  /** Customers' posts that failed in the last 24 hours. */
  failed24h: number
  /** Daily jobs that missed their turn (lib/job-heartbeat.ts). */
  lateJobs: { label: string; lastRan: string | null }[]
}
interface SignalState { signals: Signals | null; error: string | null; refresh: () => void }

const SignalContext = createContext<SignalState>({ signals: null, error: null, refresh: () => {} })
export const useSignals = () => useContext(SignalContext)

/** A small arc reactor. Decorative. */
export function ReactorMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="cmd-mark" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="18" className="cmd-mark-ring" />
      <circle cx="20" cy="20" r="13" className="cmd-mark-dash" />
      <circle cx="20" cy="20" r="6" className="cmd-mark-core" />
    </svg>
  )
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/admin'
  const current = screenFor(pathname)
  const [drawer, setDrawer] = useState(false)
  const [palette, setPalette] = useState(false)
  const [signals, setSignals] = useState<Signals | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(() => {
    fetch('/api/admin/signals', { cache: 'no-store' })
      .then(async r => (r.ok ? r.json() : Promise.reject(new Error((await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`))))
      .then((s: Signals) => { setSignals(s); setError(null) })
      .catch((e: Error) => setError(e.message))
  }, [])
  useVisiblePoll(refresh, 300_000)

  useEffect(() => { setDrawer(false) }, [pathname])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(v => !v) }
      if (e.key === 'Escape') setDrawer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const badge = (href: string) => {
    if (!signals) return 0
    if (href === '/admin/failure-log') return signals.failed24h
    return signals.waiting.filter(w => w.href === href).reduce((n, w) => n + w.count, 0)
  }
  const waiting = signals?.waiting.reduce((n, w) => n + w.count, 0) ?? 0
  const failed = signals?.failed24h ?? 0
  const late = signals?.lateJobs?.length ?? 0
  const status = error ? { tone: 'bad', text: 'Signal lost' }
    : !signals ? { tone: 'idle', text: 'Linking' }
    : failed > 0 ? { tone: 'bad', text: `${failed} failed post${failed === 1 ? '' : 's'}` }
    : late > 0 ? { tone: 'bad', text: `${late} job${late === 1 ? '' : 's'} not running` }
    : waiting > 0 ? { tone: 'warn', text: `${waiting} waiting on you` }
    : { tone: 'good', text: 'All clear' }

  return (
    <SignalContext.Provider value={{ signals, error, refresh }}>
      <div className="cmd dark">
        <div className="cmd-backdrop" aria-hidden="true" />
        {drawer && <button className="cmd-scrim" aria-label="Close menu" onClick={() => setDrawer(false)} />}

        <aside className={`cmd-rail ${drawer ? 'is-open' : ''}`}>
          <div className="cmd-brand">
            <ReactorMark />
            <div><b>SocialMate</b><span>Command</span></div>
            <button className="cmd-icon-btn cmd-only-small ml-auto" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={18} /></button>
          </div>
          <nav aria-label="Admin">
            {ADMIN_NAV.map(g => (
              <div key={g.name} className="cmd-group">
                <p>{g.name}</p>
                {g.screens.map(({ href, label, icon: Icon }) => {
                  const active = current.screen.href === href
                  const n = badge(href)
                  return (
                    <Link key={href} href={href} prefetch={false} aria-current={active ? 'page' : undefined} className={`cmd-link ${active ? 'is-active' : ''}`}>
                      <Icon size={16} strokeWidth={1.7} />
                      <span>{label}</span>
                      {n > 0 && <em className={href === '/admin/failure-log' ? 'is-bad' : ''}>{n}</em>}
                    </Link>
                  )
                })}
              </div>
            ))}
          </nav>
          <Link href="/dashboard" prefetch={false} className="cmd-link cmd-exit"><LogOut size={16} strokeWidth={1.7} /><span>Back to the app</span></Link>
        </aside>

        <div className="cmd-main">
          <div className="cmd-bar">
            <button className="cmd-icon-btn cmd-only-small" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu size={20} /></button>
            <button className="cmd-search" onClick={() => setPalette(true)}>
              <Search size={15} /><span>Jump to a screen or a user</span><kbd>Ctrl K</kbd>
            </button>
            <Link href="/admin" prefetch={false} className={`cmd-status is-${status.tone}`} title={error ?? undefined}><i />{status.text}</Link>
            <Clock />
          </div>
          <main key={pathname} className="cmd-view">{children}</main>
        </div>
        {palette && <CommandPalette onClose={() => setPalette(false)} />}
      </div>
    </SignalContext.Provider>
  )
}
