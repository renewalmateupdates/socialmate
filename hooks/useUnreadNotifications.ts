'use client'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { fetchJsonShared, forgetShared } from '@/lib/shared-fetch'
import { useVisiblePoll } from '@/hooks/useVisiblePoll'
import { supabase } from '@/lib/supabase'
import {
  UNREAD_CACHE_KEY,
  freshUnread,
  modeFromSystem,
  unreadEntry,
  unreadFromStored,
  unreadPollMs,
  type UnreadMode,
} from '@/lib/unread-cache'

const UNREAD_URL = '/api/notifications/count'
const CHANGED_EVENT = 'sm:notifications-changed'
// Under the minute poll, so each tick's first badge asks the server and the
// other badges, in this tab or another one, share that answer.
const MAX_AGE_MS = 50_000
// "Mark all read" updates every row at once: one refresh per burst.
const BURST_MS = 400

function readStored(): string | null {
  try { return localStorage.getItem(UNREAD_CACHE_KEY) } catch { return null }
}

// One Realtime channel per tab, shared by every badge (lib/unread-cache.ts
// says why the mode starts at 'poll' and how it changes).
let channel: RealtimeChannel | null = null
let channelUid = ''
let mode: UnreadMode = 'poll'
let burst: ReturnType<typeof setTimeout> | undefined
let missedWhileHidden = false
const modeListeners = new Set<() => void>()

function setMode(next: UnreadMode): void {
  if (next === mode) return
  mode = next
  modeListeners.forEach(fn => fn())
}

function subscribeMode(fn: () => void): () => void {
  modeListeners.add(fn)
  return () => { modeListeners.delete(fn) }
}

function onRowChanged(): void {
  clearTimeout(burst)
  burst = setTimeout(() => {
    // A hidden tab makes no requests; it catches up when it is shown again.
    if (document.visibilityState !== 'visible') { missedWhileHidden = true; return }
    notificationsChanged()
  }, BURST_MS)
}

function onVisible(): void {
  if (document.visibilityState === 'visible' && missedWhileHidden) {
    missedWhileHidden = false
    notificationsChanged()
  }
}

function stopListening(): void {
  if (channel) void supabase.removeChannel(channel)
  channel = null
  channelUid = ''
  setMode('poll')
}

function listenFor(uid: string): void {
  if (channel && channelUid === uid) return
  stopListening()
  channelUid = uid
  const filter = `user_id=eq.${uid}`
  channel = supabase
    .channel(`unread-${uid}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter }, onRowChanged)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications', filter }, onRowChanged)
    .on('system', {}, (msg: unknown) => {
      const next = modeFromSystem(msg)
      if (next) setMode(next)
    })
    .subscribe(status => {
      // SUBSCRIBED alone proves nothing (see lib/unread-cache.ts); anything
      // else means the socket is down, so poll until Postgres confirms again.
      if (String(status) !== 'SUBSCRIBED') setMode('poll')
    })
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onVisible)
    document.addEventListener('visibilitychange', onVisible)
  }
}

/**
 * The unread notification count, for every badge on the page: the bell, and
 * the Notifications link in the sidebar. They used to poll separately (the
 * bell fetched the whole list each minute just to count it), four requests a
 * minute per open tab; then one a minute per visible tab (#817); then about
 * one a minute per person, shared between their open tabs (lib/unread-cache.ts).
 * Now a new or read notification is pushed over Realtime, and the poll drops to
 * every 15 minutes once Realtime is confirmed working.
 */
export function useUnreadNotifications(): number {
  const [unread, setUnread] = useState(0)
  const currentMode = useSyncExternalStore(subscribeMode, () => mode, () => 'poll' as UnreadMode)
  const uidRef = useRef('')

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { stopListening(); return }
    uidRef.current = user.id
    listenFor(user.id)
    // Another tab asked a moment ago: use its answer.
    const cached = freshUnread(readStored(), user.id, Date.now(), MAX_AGE_MS)
    if (cached !== null) { setUnread(cached); return }
    const d = await fetchJsonShared<{ unread?: number }>(UNREAD_URL, MAX_AGE_MS)
    if (d && typeof d.unread === 'number') {
      setUnread(d.unread)
      try { localStorage.setItem(UNREAD_CACHE_KEY, unreadEntry(d.unread, user.id, Date.now())) } catch { /* private mode */ }
    }
  }, [])

  const run = useCallback(() => { void load() }, [load])
  useVisiblePoll(run, unreadPollMs(currentMode))

  useEffect(() => {
    // Marked read here, in this tab, or pushed over Realtime.
    window.addEventListener(CHANGED_EVENT, run)
    // A new answer from another tab, shown at once.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== UNREAD_CACHE_KEY) return
      const n = unreadFromStored(e.newValue, uidRef.current)
      if (n !== null) setUnread(n)
    }
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(CHANGED_EVENT, run)
      window.removeEventListener('storage', onStorage)
    }
  }, [run])

  return unread
}

/**
 * Call after marking notifications read or deleting them, so every badge
 * shows the new count now rather than at the next poll, in every tab.
 */
export function notificationsChanged(): void {
  // Forget once, before telling the badges: the first one to hear asks the
  // server and the rest, here and in other tabs, share its answer.
  forgetShared(UNREAD_URL)
  try { localStorage.removeItem(UNREAD_CACHE_KEY) } catch { /* private mode */ }
  window.dispatchEvent(new Event(CHANGED_EVENT))
}
