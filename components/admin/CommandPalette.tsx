'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CornerDownLeft, Search, User } from 'lucide-react'
import { ADMIN_NAV } from './nav'

type Hit = { key: string; label: string; sub: string; href: string; group: string; icon: typeof User }
type UserRow = { user_id: string; email: string; plan?: string | null }

const SCREENS: (Hit & { text: string })[] = ADMIN_NAV.flatMap(g => g.screens.map(s => ({
  key: s.href, label: s.label, sub: s.sub, href: s.href, group: g.name, icon: s.icon as typeof User,
  text: `${s.label} ${s.sub} ${s.keywords ?? ''} ${g.name}`.toLowerCase(),
})))

/** Ctrl+K: any screen, or any account by email. Mounted only while open. */
export default function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const [users, setUsers] = useState<UserRow[] | null>(null)
  const [userError, setUserError] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const asked = useRef(false)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    input.current?.focus()
    return () => before?.focus?.()
  }, [])

  const term = q.trim().toLowerCase()
  // The user list is read once, and only when someone types enough to want it.
  useEffect(() => {
    if (term.length < 2 || asked.current) return
    asked.current = true
    fetch('/api/admin/users')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(j => setUsers(j.users ?? []))
      .catch(() => setUserError(true))
  }, [term])

  const hits = useMemo<Hit[]>(() => {
    const words = term.split(/\s+/).filter(Boolean)
    const screens: Hit[] = SCREENS.filter(s => words.every(w => s.text.includes(w)))
    if (term.length < 2 || !users) return screens
    const people = users.filter(u => u.email?.toLowerCase().includes(term)).slice(0, 8)
      .map(u => ({ key: u.user_id, label: u.email, sub: u.plan ? `${u.plan} plan` : 'Account', href: `/admin/users/${u.user_id}`, group: 'Accounts', icon: User }))
    return [...screens, ...people]
  }, [term, users])

  const index = Math.min(at, Math.max(hits.length - 1, 0))
  const go = (h?: Hit) => { if (h) { onClose(); router.push(h.href) } }

  return (
    <div className="cmd-palette" role="dialog" aria-modal="true" aria-label="Jump to" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="cmd-palette-box">
        <label className="cmd-palette-input">
          <Search size={18} />
          <input
            ref={input} value={q} placeholder="Where to?" aria-label="Search screens and accounts"
            onChange={e => { setQ(e.target.value); setAt(0) }}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(index + 1, hits.length - 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(index - 1, 0)) }
              if (e.key === 'Enter') go(hits[index])
              if (e.key === 'Escape') onClose()
              if (e.key === 'Tab') e.preventDefault()
            }}
          />
          <kbd>Esc</kbd>
        </label>
        <ul>
          {hits.map((h, i) => (
            <li key={h.key}>
              {(i === 0 || hits[i - 1].group !== h.group) && <p>{h.group}</p>}
              <button
                className={i === index ? 'is-on' : ''} onMouseMove={() => setAt(i)} onClick={() => go(h)}
                ref={el => { if (i === index) el?.scrollIntoView({ block: 'nearest' }) }}
              >
                <h.icon size={16} strokeWidth={1.7} />
                <span><b>{h.label}</b><i>{h.sub}</i></span>
                {i === index && <CornerDownLeft size={14} />}
              </button>
            </li>
          ))}
          {hits.length === 0 && <li className="cmd-palette-empty">{userError ? 'No screen matches, and the user list did not load.' : term.length >= 2 && !users ? 'Searching accounts…' : 'Nothing matches that.'}</li>}
        </ul>
      </div>
    </div>
  )
}
