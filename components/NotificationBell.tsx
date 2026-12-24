'use client'
import { useEffect, useRef, useState, useCallback } from 'react'
import Link from 'next/link'
import { AlertTriangle, Bell, CheckCircle2, XCircle } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { notificationsChanged, useUnreadNotifications } from '@/hooks/useUnreadNotifications'

interface Notification {
  id: string
  type: string
  title: string
  message: string | null
  action_url: string | null
  read: boolean
  created_at: string
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function typeIcon(type: string): LucideIcon {
  if (type === 'post_published') return CheckCircle2
  if (type === 'post_failed')    return XCircle
  if (type === 'clip_quota')     return AlertTriangle
  return Bell
}

/**
 * The bell in the sidebar. In the phone menu (`onNavigate` closes it) it opens the
 * Notifications page: the list used to open past the edge of that menu, where all
 * but its first few letters were cut off.
 */
export default function NotificationBell({ onNavigate }: { onNavigate?: () => void }) {
  const [open, setOpen]                   = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading]             = useState(false)
  const [marking, setMarking]             = useState(false)
  const [panelPos, setPanelPos]           = useState({ top: 0, left: 0 })
  const buttonRef                         = useRef<HTMLButtonElement>(null)

  // The badge reads the shared count. The list is fetched only when the panel
  // opens: it used to be fetched every minute, in both copies of the sidebar,
  // just to count it.
  const unread      = useUnreadNotifications()
  // Older unread ones can sit past the 50 the panel lists. They count too, or
  // the badge stays up with no button to clear it.
  const unreadCount = Math.max(notifications.filter(n => !n.read).length, unread)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/notifications')
      if (res.ok) {
        const { notifications: data } = await res.json()
        setNotifications(data ?? [])
      }
    } catch { /* silent */ } finally {
      setLoading(false)
    }
  }, [])

  // Close panel on outside click
  useEffect(() => {
    if (!open) return
    function handle(e: MouseEvent) {
      if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
        // Check if click is inside the fixed panel (by id)
        const panel = document.getElementById('notification-panel')
        if (panel && panel.contains(e.target as Node)) return
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [open])

  const openPanel = () => {
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      // Position panel to the right of the sidebar button
      setPanelPos({
        top: rect.bottom + 8,
        left: rect.right + 8,
      })
    }
    setOpen(o => !o)
    if (!open) load()
  }

  const markAllRead = async () => {
    if (marking) return
    setMarking(true)
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      })
      // Say read only once it is: a refused update left the badge up over a
      // list that looked cleared.
      if (!res.ok) { console.warn('[bell] mark all read failed:', res.status); return }
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
      notificationsChanged()
    } catch { /* silent */ } finally {
      setMarking(false)
    }
  }

  const markOneRead = async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).then(() => notificationsChanged()).catch(() => {})
  }

  const face = (
    <>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 flex items-center justify-center rounded-full text-[10px] font-extrabold text-white px-1" style={{ background: '#ef4444' }}>
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </>
  )

  if (onNavigate) {
    return (
      <Link href="/notifications" onClick={onNavigate} aria-label="Notifications"
        className="relative flex items-center justify-center w-8 h-8 rounded-xl transition-all hover:opacity-80 before:absolute before:-inset-1.5"
        style={{ color: 'var(--text-muted)' }}>
        {face}
      </Link>
    )
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={openPanel}
        className="relative flex items-center justify-center w-8 h-8 rounded-xl transition-all hover:opacity-80"
        style={{ color: 'var(--text-muted)' }}
        aria-label="Notifications"
      >
        {face}
      </button>

      {open && (
        <div
          id="notification-panel"
          className="fixed w-80 rounded-2xl shadow-xl z-[9999] overflow-hidden"
          style={{
            top: panelPos.top,
            left: panelPos.left,
            background: 'var(--surface)',
            border: '1px solid var(--border-mid)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid var(--border-mid)' }}>
            <span className="text-sm font-extrabold" style={{ color: 'var(--text)' }}>Notifications</span>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                disabled={marking}
                className="text-xs font-semibold transition-opacity hover:opacity-70 disabled:opacity-40"
                style={{ color: 'var(--accent, #7c3aed)' }}
              >
                {marking ? 'Marking…' : 'Mark all read'}
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div className="flex items-center justify-center py-10 text-sm" style={{ color: 'var(--text-faint)' }}>
                Loading…
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <Bell className="w-7 h-7" strokeWidth={1.5} style={{ color: 'var(--text-faint)' }} />
                <p className="text-sm" style={{ color: 'var(--text-faint)' }}>No notifications yet</p>
              </div>
            ) : (
              notifications.map(n => {
                const Inner = (
                  <div
                    key={n.id}
                    onClick={() => { if (!n.read) markOneRead(n.id) }}
                    className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors hover:opacity-80 ${!n.read ? 'opacity-100' : 'opacity-60'}`}
                    style={{ borderBottom: '1px solid var(--border-subtle)' }}
                  >
                    {(() => {
                      const Icon = typeIcon(n.type)
                      return <Icon size={16} strokeWidth={1.75} className="shrink-0 mt-0.5" />
                    })()}
                    <div className="flex-1 min-w-0">
                      {/* The title says what happened: "A scheduled post did not go out". */}
                      <p className="text-xs leading-snug break-words" style={{ color: 'var(--text)', fontWeight: n.read ? 500 : 700 }}>{n.title}</p>
                      {n.message && <p className="text-xs leading-snug mt-0.5 break-words" style={{ color: 'var(--text-muted)' }}>{n.message}</p>}
                      <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-faint)' }}>{timeAgo(n.created_at)}</p>
                    </div>
                    {!n.read && (
                      <div className="w-2 h-2 rounded-full shrink-0 mt-1.5" style={{ background: 'var(--accent, #7c3aed)' }} />
                    )}
                  </div>
                )
                return n.action_url ? (
                  <Link key={n.id} href={n.action_url} onClick={() => { setOpen(false); if (!n.read) markOneRead(n.id) }}>
                    {Inner}
                  </Link>
                ) : (
                  <div key={n.id}>{Inner}</div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
