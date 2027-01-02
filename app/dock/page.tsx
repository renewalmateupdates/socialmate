'use client'
import StreamerGearLink from '@/components/StreamerGearLink'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import { useXBoosterBalance } from '@/hooks/useXBoosterBalance'
import { CAMPAIGN_PLATFORMS, PAID_ONLY_PLATFORMS } from '@/lib/campaigns'
import { canPostToX } from '@/lib/x-posting'
import { PLATFORM_NAMES } from '../campaigns/shared'

// The OBS dock (Dec 18, 2026): SocialMate in a narrow panel inside OBS
// (Docks > Custom Browser Docks, URL socialmate.studio/dock). Post a quick
// "I'm live" to text platforms, see what's coming up, and jump to go-live
// alerts. Built for ~300 px wide and always dark, like OBS.

type Upcoming = { id: string; content: string; scheduled_at: string; platforms: string[] }

export default function DockPage() {
  const { plan, activeWorkspaceId } = useWorkspace()
  const boosters = useXBoosterBalance()
  const [connected, setConnected] = useState<string[]>([])
  const [picked, setPicked]       = useState<string[]>([])
  const [text, setText]           = useState('')
  const [busy, setBusy]           = useState(false)
  const [note, setNote]           = useState<{ ok: boolean; msg: string } | null>(null)
  const [upcoming, setUpcoming]   = useState<Upcoming[]>([])

  useEffect(() => {
    fetch('/api/accounts/connected').then(r => (r.ok ? r.json() : { platforms: [] })).then(d => {
      const usable = (d.platforms ?? []).filter((p: string) => (CAMPAIGN_PLATFORMS as readonly string[]).includes(p))
      setConnected(usable)
      setPicked(usable.filter((p: string) => !PAID_ONLY_PLATFORMS.includes(p)))
    }).catch(() => setConnected([]))
    loadUpcoming()
  }, [])

  async function loadUpcoming() {
    const { data, error } = await supabase.from('posts')
      .select('id, content, scheduled_at, platforms')
      .eq('status', 'scheduled')
      .gte('scheduled_at', new Date().toISOString())
      .order('scheduled_at', { ascending: true })
      .limit(5)
    if (error) console.warn('[dock] upcoming read failed:', error.message)
    setUpcoming((data ?? []) as Upcoming[])
  }

  const xOk = canPostToX(plan, boosters ?? 0)

  async function postNow() {
    setBusy(true); setNote(null)
    try {
      const res = await fetch('/api/posts/create', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ content: text.trim(), platforms: picked, workspaceId: activeWorkspaceId }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { setNote({ ok: false, msg: d.error || 'Could not post. Try again.' }); return }
      setNote({ ok: true, msg: d.sentToClient ? 'Waiting for your client\'s okay.' : 'Sent. It goes out in a few seconds.' })
      setText('')
    } catch {
      setNote({ ok: false, msg: 'Could not reach SocialMate. Check your connection.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#0e0e12] text-gray-100 p-3 text-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="font-black">SocialMate Studio</span>
        <Link href="/dashboard" target="_blank" className="text-xs text-amber-400 hover:underline">Open app</Link>
      </div>

      <label htmlFor="dock-text" className="block text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-1">Post now</label>
      <textarea id="dock-text" value={text} onChange={e => setText(e.target.value)} rows={4} maxLength={2000}
        placeholder="Going live now: ranked grind. Come hang out."
        className="w-full rounded-lg bg-[#1a1a22] border border-[#2a2a35] px-2.5 py-2 focus:outline-none focus:border-amber-400 resize-y" />

      {connected.length === 0 ? (
        <p className="text-xs text-gray-400 mt-2">
          Connect a text platform (Bluesky, Discord, Telegram, Mastodon, LinkedIn or X) in the <Link href="/accounts" target="_blank" className="text-amber-400 underline">app</Link> to post from here.
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {connected.map(p => {
            const locked = p === 'twitter' && !xOk
            const on = picked.includes(p)
            return (
              <button key={p} type="button" disabled={locked} aria-pressed={on}
                title={locked ? 'X needs Pro or an X Booster pack' : undefined}
                onClick={() => setPicked(l => (l.includes(p) ? l.filter(x => x !== p) : [...l, p]))}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold border ${on ? 'border-amber-400 bg-amber-400/15' : 'border-[#2a2a35] text-gray-400'} disabled:opacity-40`}>
                {PLATFORM_NAMES[p] ?? p}
              </button>
            )
          })}
        </div>
      )}

      <button onClick={postNow} disabled={busy || !text.trim() || !picked.length}
        className="mt-3 w-full min-h-[44px] rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-black disabled:opacity-50">
        {busy ? 'Posting...' : 'Post everywhere'}
      </button>
      {note && <p role="status" className={`text-xs mt-2 ${note.ok ? 'text-emerald-400' : 'text-red-400'}`}>{note.msg}</p>}

      <div className="mt-5">
        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-1">Coming up</p>
        {upcoming.length === 0 ? (
          <p className="text-xs text-gray-500">Nothing scheduled.</p>
        ) : (
          <ul className="space-y-1.5">
            {upcoming.map(u => (
              <li key={u.id} className="rounded-md bg-[#1a1a22] px-2 py-1.5">
                <p className="text-[11px] text-gray-400">
                  {new Date(u.scheduled_at).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })} · {u.platforms.map(p => PLATFORM_NAMES[p] ?? p).join(', ')}
                </p>
                <p className="text-xs truncate">{u.content}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link href="/live-alerts" target="_blank" className="block mt-5 rounded-lg border border-[#2a2a35] px-3 py-2 text-xs hover:border-amber-400">
        <span className="font-bold">Go-live alerts</span>
        <span className="block text-gray-400">Post automatically every time your stream starts.</span>
      </Link>
      <StreamerGearLink from="dock" className="mt-3" />
    </main>
  )
}
