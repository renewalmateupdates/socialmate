'use client'
// Watches Twitch chats from this tab and clips the moment chat goes off. The
// listening happens here, so it costs nothing; only making a clip calls our
// server, which asks Twitch as the person who connected it. It stops with the
// tab, and the screen says so.
import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, ExternalLink, Loader2, Pencil, Play, Plus, Radio, Square, X } from 'lucide-react'
import { track } from '@/lib/analytics'
import { useVisiblePoll } from '@/hooks/useVisiblePoll'
import { CLIP_LENGTHS } from '@/lib/clips/moments'
import { CAUGHT_KEPT, CAUGHT_KEY, ChatMeter, LIVE_CLIPS_A_DAY, LIVE_MAX_CHANNELS, LIVE_REASONS, SENSITIVITY, channelName, readCaught, type Caught, type Reading, type SensitivityId } from '@/lib/clips/live'
import { LiveChat, type ChatState } from '@/lib/clips/live-chat'
import type { LiveChannel } from '@/lib/twitch'

const SAVED_KEY = 'sm_live_channels'
const STATUS_EVERY_MS = 3 * 60_000
type Mode = 'clip' | 'mark'
interface Saved { logins: string[]; level: SensitivityId; seconds: number; mode: Mode }
type Channel = LiveChannel & { checkedAt: number; blocked?: boolean }

function readSaved(raw: string | null): Saved {
  const base: Saved = { logins: [], level: 'normal', seconds: 30, mode: 'clip' }
  try {
    const s = JSON.parse(raw ?? '{}')
    return {
      logins:  Array.isArray(s.logins) ? s.logins.map((l: unknown) => channelName(String(l))).filter(Boolean).slice(0, LIVE_MAX_CHANNELS) : [],
      level:   SENSITIVITY.some(x => x.id === s.level) ? s.level : base.level,
      seconds: (CLIP_LENGTHS as readonly number[]).includes(s.seconds) ? s.seconds : base.seconds,
      mode:    s.mode === 'mark' ? 'mark' : 'clip',
    }
  } catch { return base }
}
const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const select = 'mt-1 min-h-[44px] w-full rounded-xl border border-edge bg-void px-3 text-base text-ink-high outline-none focus:border-edge-lit sm:text-sm'

export default function CatchLive({ connected }: { connected: boolean }) {
  const [saved, setSaved] = useState<Saved>(() => readSaved(null))
  const [channels, setChannels] = useState<Channel[]>([])
  const [typed, setTyped] = useState('')
  const [adding, setAdding] = useState(false)
  const [problem, setProblem] = useState('')
  const [running, setRunning] = useState(false)
  const [chat, setChat] = useState<ChatState>('connecting')
  const [readings, setReadings] = useState<Record<string, Reading>>({})
  const [caught, setCaught] = useState<Caught[]>([])

  const reader = useRef<LiveChat | null>(null)
  const release = useRef<(() => void) | null>(null)
  const meters = useRef(new Map<string, { meter: ChatMeter; looked: number }>())
  const timers = useRef<number[]>([])
  // What the chat reader needs to see as it is now, not as it was at Start.
  const live = useRef({ channels, saved })
  useEffect(() => { live.current = { channels, saved } }, [channels, saved])

  const change = useCallback((next: Partial<Saved>) => setSaved(s => {
    const all = { ...s, ...next }
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(all)) } catch { /* storage blocked */ }
    return all
  }), [])
  const keep = useCallback((edit: (list: Caught[]) => Caught[]) => setCaught(list => {
    const next = edit(list).slice(0, CAUGHT_KEPT)
    try { localStorage.setItem(CAUGHT_KEY, JSON.stringify(next)) } catch { /* storage blocked */ }
    return next
  }), [])

  const lookUp = useCallback(async (logins: string[]): Promise<Channel[]> => {
    const res = await fetch(`/api/clips/live?channels=${encodeURIComponent(logins.join(','))}`)
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !Array.isArray(data.channels)) throw new Error(data.error || 'Twitch did not answer. Try again in a minute.')
    return (data.channels as LiveChannel[]).map(c => ({ ...c, checkedAt: Date.now() }))
  }, [])
  const refresh = useCallback(async () => {
    const logins = live.current.channels.map(c => c.login)
    if (!logins.length) return
    try {
      const now = await lookUp(logins)
      setChannels(list => list.map(c => ({ ...c, ...now.find(n => n.login === c.login) })))
    } catch (e) { console.warn('[live] status not refreshed', e) }
  }, [lookUp])
  useVisiblePoll(refresh, STATUS_EVERY_MS)

  useEffect(() => {
    let gone = false
    let s = readSaved(null)
    try {
      s = readSaved(localStorage.getItem(SAVED_KEY))
      // A clip that was still being made when the tab closed: its moment stands.
      setCaught(readCaught(localStorage.getItem(CAUGHT_KEY)).map(c => (c.state === 'making' ? { ...c, state: 'marked' as const } : c)))
    } catch { /* storage blocked */ }
    setSaved(s)
    if (s.logins.length) lookUp(s.logins).then(list => { if (!gone) setChannels(list) }).catch(e => { if (!gone) setProblem(e.message) })
    const running = timers.current
    return () => { gone = true; reader.current?.close(); release.current?.(); running.forEach(t => window.clearTimeout(t)) }
  }, [lookUp])

  async function add() {
    const login = channelName(typed)
    if (!login) { setProblem('Type a Twitch channel name, like the one in twitch.tv/name.'); return }
    if (channels.some(c => c.login === login)) { setTyped(''); return }
    if (channels.length >= LIVE_MAX_CHANNELS) { setProblem(`${LIVE_MAX_CHANNELS} channels is the most one tab watches. Remove one first.`); return }
    setAdding(true); setProblem('')
    try {
      const [found] = await lookUp([login])
      if (!found) throw new Error(`There is no Twitch channel called ${login}.`)
      const next = [...channels, found]
      setChannels(next); change({ logins: next.map(c => c.login) }); setTyped('')
      if (running) { meters.current.set(found.login, { meter: new ChatMeter(Date.now()), looked: 0 }); reader.current?.set(next.map(c => c.login)) }
    } catch (e) { setProblem(e instanceof Error ? e.message : 'That channel could not be added.') }
    finally { setAdding(false) }
  }
  function remove(login: string) {
    const next = channels.filter(c => c.login !== login)
    setChannels(next); change({ logins: next.map(c => c.login) })
    meters.current.delete(login)
    if (!next.length) stop(); else reader.current?.set(next.map(c => c.login))
  }

  // ── A moment ──

  const finish = useCallback((clipId: string, wait: number[]) => {
    const [first, ...rest] = wait
    timers.current.push(window.setTimeout(async () => {
      let made: { url: string; title: string; thumb: string } | undefined
      try {
        const res = await fetch(`/api/clips/twitch/capture?ids=${encodeURIComponent(clipId)}`)
        made = res.ok ? (await res.json()).clips?.[0] : undefined
      } catch { /* asked again below */ }
      if (made) { const { url, title, thumb } = made; keep(l => l.map(c => (c.id === clipId ? { ...c, state: 'ready', url, title, thumb } : c))); track('live_clip_made', {}) }
      else if (rest.length) finish(clipId, rest)
      else { keep(l => l.map(c => (c.id === clipId ? { ...c, state: 'failed', why: 'Twitch did not finish this clip.' } : c))); track('live_clip_failed', { reason: 'not finished' }) }
    }, first))
  }, [keep])

  const caughtOne = useCallback(async (login: string, reading: Reading) => {
    let channel = live.current.channels.find(c => c.login === login)
    if (!channel) return
    // People chat in offline channels too. The last answer may be old in a
    // background tab, which isn't polled, so ask once more before ignoring it.
    if (!channel.live) {
      if (Date.now() - channel.checkedAt < STATUS_EVERY_MS) return
      await refresh()
      channel = (await lookUp([login]).catch(() => []))[0]
      if (!channel?.live) return
    }
    const { mode, seconds } = live.current.saved
    const id = `${login}-${Date.now()}`, making = mode === 'clip' && !live.current.channels.find(c => c.login === login)?.blocked
    keep(l => [{ id, at: Date.now(), login, name: channel!.name, reasons: reading.reasons, state: making ? 'making' : 'marked' }, ...l])
    if (!making) return
    const settle = (why: string) => keep(l => l.map(c => (c.id === id ? { ...c, state: 'marked', why } : c)))
    try {
      const res = await fetch('/api/clips/twitch/capture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channelId: channel.id, seconds }) })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.id) {
        keep(l => l.map(c => (c.id === id ? { ...c, id: data.id, editUrl: data.editUrl ?? undefined } : c)))
        finish(data.id, [20_000, 25_000, 40_000])
        return
      }
      settle(data.error || 'No clip was made.')
      track('live_clip_failed', { reason: String(data.error ?? res.status).slice(0, 80) })
      if (data.offline) setChannels(l => l.map(c => (c.login === login ? { ...c, live: false, checkedAt: Date.now() } : c)))
      if (data.blocked) setChannels(l => l.map(c => (c.login === login ? { ...c, blocked: true } : c)))
      if (data.stop || data.reconnect) { setProblem(data.error); change({ mode: 'mark' }) }
    } catch { settle('Your connection dropped, so no clip was made.') }
  }, [change, finish, keep, lookUp, refresh])

  // ── Start and stop ──

  async function start() {
    if (!channels.length || running) return
    setProblem('')
    // Held while listening: browsers don't put a tab that holds a lock to sleep,
    // and a second tab would clip everything twice.
    if (navigator.locks) {
      const got = await new Promise<boolean>(done => {
        void navigator.locks.request('sm-catch-live', { ifAvailable: true }, lock => {
          if (!lock) { done(false); return }
          done(true)
          return new Promise<void>(r => { release.current = r })
        })
      })
      if (!got) { setProblem('Another tab is already watching. Use that one, or close it first.'); return }
    }
    const now = Date.now()
    meters.current = new Map(channels.map(c => [c.login, { meter: new ChatMeter(now), looked: 0 }]))
    reader.current = new LiveChat(line => {
      const m = meters.current.get(line.channel)
      if (!m) return
      const at = Date.now()
      m.meter.hear(line.user, line.text, at)
      // On messages, not on a timer: a background tab's timers run once a minute.
      if (at - m.looked < 400) return
      m.looked = at
      const hit = m.meter.fire(at, live.current.saved.level)
      if (hit) void caughtOne(line.channel, hit)
    }, state => {
      setChat(state)
      if (state === 'lost') meters.current.forEach(m => m.meter.reset(Date.now()))
    })
    reader.current.set(channels.map(c => c.login))
    setRunning(true)
    void refresh()
    track('live_catch_started', { channels: channels.length, mode: saved.mode, level: saved.level })
  }
  function stop() {
    reader.current?.close(); reader.current = null
    release.current?.(); release.current = null
    setRunning(false); setReadings({})
  }
  // The meters only, from what this tab already heard: no request is made.
  const showMeters = useCallback(() => {
    if (!reader.current) return
    setReadings(Object.fromEntries(Array.from(meters.current, ([login, m]) => [login, m.meter.read(Date.now(), live.current.saved.level)])))
  }, [])
  useVisiblePoll(showMeters, 1000)

  const canClip = connected || saved.mode === 'mark'
  const learning = running && Object.values(readings).some(r => r.learning)

  return (
    <div className="dark rounded-3xl border border-edge bg-void p-4 text-ink-body sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-ink-high">Clip a stream while it is live</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">Reads the Twitch chats you choose and clips the moment one goes off. It works while this tab is open, so keep it open and your computer awake. A phone stops it when the screen locks.</p>
          </div>

          <form onSubmit={e => { e.preventDefault(); void add() }} className="flex gap-2">
            <input value={typed} onChange={e => setTyped(e.target.value)} placeholder="Twitch channel name" aria-label="Twitch channel name" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-edge bg-void px-3 text-base text-ink-high outline-none focus:border-edge-lit" />
            <button type="submit" disabled={adding} className="flex min-h-[48px] items-center gap-1.5 rounded-xl border border-edge bg-raised px-4 text-sm font-bold text-ink-high hover:border-edge-lit disabled:opacity-60">{adding ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add</button>
          </form>

          {channels.length > 0 && (
            <ul className="space-y-2">
              {channels.map(c => {
                const r = readings[c.login]
                return (
                  <li key={c.login} className="flex items-center gap-3 rounded-xl border border-edge bg-panel py-1.5 pl-3 pr-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {c.avatar && <img src={c.avatar} alt="" className="h-9 w-9 shrink-0 rounded-full" />}
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm"><span className="truncate font-bold text-ink-high">{c.name}</span>
                        <span className={`shrink-0 text-xs ${c.live ? 'text-jade' : 'text-ink-faint'}`}>{c.live ? `Live, ${c.viewers.toLocaleString()} watching` : 'Offline'}</span></p>
                      {running && r ? (
                        <>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-raised" role="meter" aria-label={`How excited ${c.name}’s chat is`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, r.heat) * 100)}><div className={`h-full rounded-full transition-[width] duration-500 ${r.heat >= 1 ? 'bg-red-500' : 'bg-amber'}`} style={{ width: `${Math.min(100, r.heat * 100)}%` }} /></div>
                          <p className="mt-1 text-[11px] text-ink-muted">{r.learning ? 'Learning what is normal here' : `${r.rate} messages a minute, usually ${r.usual}`}{c.blocked ? '. No clips allowed, so moments are marked' : ''}</p>
                        </>
                      ) : c.title && c.live ? <p className="truncate text-xs text-ink-muted">{c.title}</p> : null}
                    </div>
                    <button type="button" onClick={() => remove(c.login)} aria-label={`Remove ${c.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center text-ink-faint hover:text-ink-high"><X size={16} /></button>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="text-xs font-semibold text-ink-body">When chat goes off
              <select value={saved.mode} onChange={e => change({ mode: e.target.value as Mode })} className={select}><option value="clip">Make a clip</option><option value="mark">Only mark it</option></select></label>
            <label className="text-xs font-semibold text-ink-body">How often
              <select value={saved.level} onChange={e => change({ level: e.target.value as SensitivityId })} className={select}>{SENSITIVITY.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label className="text-xs font-semibold text-ink-body">Clip length
              <select value={saved.seconds} disabled={saved.mode === 'mark'} onChange={e => change({ seconds: Number(e.target.value) })} className={`${select} disabled:opacity-50`}>{CLIP_LENGTHS.map(n => <option key={n} value={n}>{n} seconds</option>)}</select></label>
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">{saved.mode === 'clip'
            ? `Clips are made on your own Twitch account, the same as pressing Clip on Twitch, up to ${LIVE_CLIPS_A_DAY} a day. Clip streamers who are happy with it.`
            : 'Nothing is posted anywhere. If you recorded the stream, open the recording in Clip maker and add these moments to it.'}</p>

          {problem && <p role="alert" className="text-sm text-red-400">{problem}</p>}
          {!canClip ? (
            <div className="rounded-2xl border border-edge bg-panel p-4">
              <p className="text-sm text-ink-body">Connect Twitch so clips can be made on your account, or choose “Only mark it” to start without.</p>
              <a href="/api/clips/twitch/connect?from=live" className="mt-3 inline-flex min-h-[48px] items-center rounded-xl bg-[#9146FF] px-5 text-sm font-bold text-white hover:opacity-90">Connect Twitch</a>
            </div>
          ) : running ? (
            <div className="space-y-2">
              <button type="button" onClick={stop} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-edge bg-raised px-4 text-sm font-bold text-ink-high hover:border-edge-lit"><Square size={14} fill="currentColor" /> Stop watching</button>
              <p role="status" className="text-xs text-ink-muted">{chat === 'on' ? (learning ? 'Listening. The first minute is spent learning what is normal in each chat.' : `Listening to ${channels.length} ${channels.length === 1 ? 'chat' : 'chats'}.`) : chat === 'lost' ? 'Lost the connection to Twitch chat. Trying again.' : 'Connecting to Twitch chat.'}</p>
            </div>
          ) : (
            <>
              <button type="button" onClick={() => void start()} disabled={!channels.length} className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber px-4 text-sm font-bold text-void hover:opacity-90 disabled:opacity-50"><Play size={15} fill="currentColor" /> Start watching</button>
              {!channels.length && <p className="text-xs text-ink-muted">Add a channel first.</p>}
            </>
          )}
        </div>

        <div className="min-w-0">
          <div className="flex min-h-[44px] items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-ink-high">Caught{caught.length ? ` (${caught.length})` : ''}</h3>
            {caught.length > 0 && <button type="button" onClick={() => keep(l => l.filter(c => c.state === 'making'))} className="min-h-[44px] text-xs font-semibold text-ink-muted hover:text-ink-high">Clear the list</button>}
          </div>
          {!caught.length ? (
            <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-edge p-6 text-center text-sm text-ink-muted"><Radio size={22} className="text-ink-faint" /> Moments show up here as chat reacts to them.</div>
          ) : (
            <ul className="space-y-2 lg:max-h-[640px] lg:overflow-y-auto lg:pr-1">
              {caught.map(c => (
                <li key={c.id} className="flex flex-col gap-2.5 rounded-xl border border-edge bg-panel p-2.5 sm:flex-row sm:gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c.thumb && <img src={c.thumb} alt="" className="aspect-video w-full shrink-0 self-start rounded-lg bg-raised object-cover sm:w-28" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink-high">{c.title || c.name}</p>
                    <p className="text-xs text-ink-muted">{c.title ? `${c.name}, ` : ''}{time(c.at)}. {c.reasons.map(r => LIVE_REASONS[r]).join(', ')}</p>
                    {c.why && <p className="mt-0.5 text-xs text-ink-faint">{c.why}</p>}
                    {c.state === 'making' && <p className="mt-1 flex items-center gap-1.5 text-xs text-amber"><Loader2 size={12} className="animate-spin" /> Twitch is making the clip</p>}
                    {c.state === 'ready' && c.url && (
                      <div className="mt-1 flex flex-wrap gap-x-4 text-xs font-semibold">
                        <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 text-ink-high hover:underline"><ExternalLink size={13} /> Watch</a>
                        {c.editUrl && Date.now() - c.at < 86_400_000 && <a href={c.editUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 text-ink-high hover:underline"><Pencil size={13} /> Trim on Twitch</a>}
                        <a href={`/compose?content=${encodeURIComponent(`${c.title || c.name}\n\n${c.url}`)}`} className="inline-flex min-h-[44px] items-center gap-1 text-amber hover:underline"><CalendarDays size={13} /> Post the link</a>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
