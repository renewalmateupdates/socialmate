'use client'
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Check, CheckCircle2, Clock } from 'lucide-react'
import PlatformIcon from '@/components/landing/PlatformIcon'
import { platformDisplayName } from '@/lib/connected-platforms'
import { CLIENT_PLATFORMS, type ClientPlatform } from '@/lib/client-link'

export type ClientAccount = { platform: ClientPlatform; name: string; renew: boolean }
export type ClientPost = { id: string; content: string; platforms: string[]; media: string[]; scheduledAt: string | null; stamp: string }

const isVideo = (url: string) => /\.(mp4|mov|webm)(\?|$)/i.test(url)
const glyph = (p: string) => (p === 'twitter' ? 'x' : p)
const never = () => () => {}
const send = (url: string, body: unknown) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const OFFLINE = 'That did not go through. Check your connection and try again.'

const primary   = 'min-h-11 px-5 bg-black text-white dark:bg-white dark:text-black text-sm font-bold rounded-xl hover:opacity-80 transition-all disabled:opacity-40'
const secondary = 'min-h-11 px-5 border border-gray-300 dark:border-gray-600 text-sm font-bold rounded-xl hover:border-gray-500 transition-all disabled:opacity-40'
const field     = 'w-full min-h-11 px-3 py-2.5 text-base sm:text-sm border border-gray-300 dark:border-gray-600 rounded-xl bg-transparent focus:outline-none focus:border-gray-500'

/** When it goes out, in the client's own time. Empty until the page knows what that is. */
function When({ at }: { at: string | null }) {
  const now = useSyncExternalStore(never, () => true, () => false)
  if (!at) return <>Goes out as soon as you approve it</>
  if (!now) return <>&nbsp;</>
  const day = new Date(at)
  return day <= new Date()
    ? <>Its time has passed, so it goes out as soon as you approve it</>
    : <>Goes out {day.toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</>
}

function Post({ token, post, onDone, onChanged }: { token: string; post: ClientPost; onDone: (said: string) => void; onChanged: () => void }) {
  const [asking, setAsking] = useState(false)
  const [note, setNote]     = useState('')
  const [busy, setBusy]     = useState(false)
  const [error, setError]   = useState<string | null>(null)

  const answer = async (kind: 'approve' | 'change') => {
    setBusy(true); setError(null)
    try {
      const res  = await send(`/api/client/${token}/review`, { postId: post.id, stamp: post.stamp, answer: kind, note })
      const data = await res.json().catch(() => ({}))
      if (res.ok) { onDone(kind === 'change' ? 'Sent back with your note.' : data.postNow ? 'Approved. It is going out now.' : 'Approved. It goes out at its time.'); return }
      setError(data.error || OFFLINE)
      if (data.changed || data.gone) onChanged()
    } catch {
      setError(OFFLINE)
    }
    setBusy(false)
  }

  return (
    <li className="bg-surface border border-theme rounded-2xl p-5">
      <div className="flex items-center gap-2 flex-wrap text-xs font-semibold text-gray-600 dark:text-gray-300 mb-3">
        {post.platforms.map(p => (
          <span key={p} className="inline-flex items-center gap-1.5 border border-theme rounded-full px-2.5 py-1">
            <PlatformIcon name={glyph(p)} size={13} />{platformDisplayName(p)}
          </span>
        ))}
      </div>
      <p className="text-base leading-relaxed whitespace-pre-wrap break-words">{post.content}</p>
      {post.media.length > 0 && (
        <div className={`mt-4 grid gap-2 ${post.media.length > 1 ? 'grid-cols-2' : ''}`}>
          {post.media.map(url => isVideo(url)
            ? <video key={url} src={url} controls playsInline preload="metadata" className="w-full max-h-[28rem] rounded-xl bg-black" />
            // eslint-disable-next-line @next/next/no-img-element -- any address, shown once
            : <img key={url} src={url} alt="Picture in this post" className="w-full max-h-[28rem] object-contain rounded-xl border border-theme" />)}
        </div>
      )}
      <p className="mt-4 text-sm text-gray-600 dark:text-gray-300 flex items-start gap-1.5">
        <Clock size={15} strokeWidth={2} className="mt-0.5 flex-shrink-0" /><span><When at={post.scheduledAt} /></span>
      </p>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600 dark:text-red-400">{error}</p>}
      {asking ? (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-bold" htmlFor={`note-${post.id}`}>What should change?</label>
          <textarea id={`note-${post.id}`} value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={1000} autoFocus className={field} />
          <div className="flex gap-2">
            <button type="button" className={primary} disabled={busy || !note.trim()} onClick={() => answer('change')}>{busy ? 'Sending...' : 'Send back'}</button>
            <button type="button" className={secondary} disabled={busy} onClick={() => setAsking(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex gap-2 flex-wrap">
          <button type="button" className={primary} disabled={busy} onClick={() => answer('approve')}>{busy ? 'Approving...' : 'Approve'}</button>
          <button type="button" className={secondary} disabled={busy} onClick={() => setAsking(true)}>Ask for a change</button>
        </div>
      )}
    </li>
  )
}

function Bluesky({ token, onConnected, onCancel }: { token: string; onConnected: () => void; onCancel: () => void }) {
  const [handle, setHandle] = useState('')
  const [code, setCode]     = useState('')
  const [busy, setBusy]     = useState(false)
  const [error, setError]   = useState<string | null>(null)
  const submit = async () => {
    setBusy(true); setError(null)
    try {
      const res  = await send('/api/accounts/bluesky/connect', { handle: handle.trim(), appPassword: code.trim(), clientToken: token })
      const data = await res.json().catch(() => ({}))
      if (res.ok) { onConnected(); return }
      setError(data.error || OFFLINE)
    } catch { setError(OFFLINE) }
    setBusy(false)
  }
  return (
    <form className="mt-3 space-y-3" onSubmit={e => { e.preventDefault(); submit() }}>
      <p className="text-sm text-gray-600 dark:text-gray-300">
        Bluesky uses an app password, not your real one.{' '}
        <a href="https://bsky.app/settings/app-passwords" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Make one on Bluesky</a>, then paste it here.
      </p>
      <label className="block text-sm font-bold">Handle
        <input value={handle} onChange={e => setHandle(e.target.value)} placeholder="name.bsky.social" autoCapitalize="none" autoCorrect="off" className={`${field} mt-1 font-normal`} />
      </label>
      <label className="block text-sm font-bold">App password
        <input value={code} onChange={e => setCode(e.target.value)} type="password" autoComplete="off" placeholder="xxxx-xxxx-xxxx-xxxx" className={`${field} mt-1 font-normal`} />
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className={primary} disabled={busy || !handle.trim() || !code.trim()}>{busy ? 'Connecting...' : 'Connect Bluesky'}</button>
        <button type="button" className={secondary} disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

export default function ClientPage({ token, from, clientName, approvals, accounts, posts, connected, problem, footer }: {
  token: string; from: string; clientName: string; approvals: boolean
  accounts: ClientAccount[]; posts: ClientPost[]; connected: string | null; problem: string | null; footer: ReactNode
}) {
  const router = useRouter()
  const [answered, setAnswered] = useState<Record<string, string>>({})
  const [going, setGoing]       = useState<ClientPlatform | null>(null)
  const [form, setForm]         = useState(false)
  const [error, setError]       = useState<string | null>(null)
  const [justNow, setJustNow]   = useState<string | null>(connected)

  const connect = async (platform: ClientPlatform) => {
    setError(null)
    if (platform === 'bluesky') { setForm(true); return }
    setGoing(platform)
    try {
      const res  = await send(`/api/client/${token}/connect`, { platform })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.url) { window.location.assign(data.url); return }
      setError(data.error || OFFLINE)
    } catch { setError(OFFLINE) }
    setGoing(null)
  }

  const waiting = posts.filter(p => !answered[p.id])
  const shown   = error ?? (justNow ? null : problem)
  const ok      = justNow && accounts.some(a => a.platform === justNow) ? `${platformDisplayName(justNow)} is connected. Thank you!` : null

  const postsSection = approvals && (
    <section aria-labelledby="posts" className="mb-10">
      <h2 id="posts" className="text-lg font-extrabold mb-1">Posts to approve</h2>
      <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
        {waiting.length > 0 ? 'Nothing here goes out until you approve it.' : 'Nothing is waiting for you. New posts show up on this page.'}
      </p>
      <ul className="space-y-4">
        {posts.map(p => answered[p.id]
          ? <li key={p.id} role="status" className="bg-surface border border-theme rounded-2xl px-5 py-4 text-sm font-semibold flex items-center gap-2"><Check size={16} strokeWidth={2.5} className="text-green-600 flex-shrink-0" />{answered[p.id]}</li>
          : <Post key={`${p.id}-${p.stamp}`} token={token} post={p} onDone={said => setAnswered(a => ({ ...a, [p.id]: said }))} onChanged={() => router.refresh()} />)}
      </ul>
    </section>
  )

  return (
    <main className="min-h-dvh bg-theme px-4 py-8 sm:py-12">
      <div className="max-w-xl mx-auto">
        <header className="mb-8">
          <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">{clientName}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight break-words">{from} looks after your posts</h1>
        </header>

        {ok && <p role="status" className="mb-6 flex items-center gap-2 text-sm font-semibold bg-surface border border-green-500/50 rounded-2xl px-4 py-3"><CheckCircle2 size={17} className="text-green-600 flex-shrink-0" />{ok}</p>}
        {shown && <p role="alert" className="mb-6 text-sm font-semibold bg-surface border border-red-500/50 rounded-2xl px-4 py-3">{shown}</p>}

        {waiting.length > 0 && postsSection}

        <section aria-labelledby="accounts" className="mb-10">
          <h2 id="accounts" className="text-lg font-extrabold mb-1">Your accounts</h2>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
            Connect the ones {from} posts to. You sign in on the platform itself, so nobody here sees your password.
          </p>
          <ul className="bg-surface border border-theme rounded-2xl divide-y divide-gray-200 dark:divide-gray-700">
            {CLIENT_PLATFORMS.map(p => {
              const mine  = accounts.filter(a => a.platform === p)
              const renew = mine.some(a => a.renew)
              return (
                <li key={p} className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <PlatformIcon name={glyph(p)} size={20} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold">{platformDisplayName(p)}</p>
                      {mine.length > 0 && <p className="text-xs text-gray-600 dark:text-gray-300 truncate">{mine.map(a => a.name).join(', ')}</p>}
                      {renew && <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Needs connecting again. LinkedIn asks for this every two months.</p>}
                    </div>
                    {mine.length > 0 && !renew
                      ? <span className="text-sm font-semibold text-green-700 dark:text-green-400 flex items-center gap-1"><Check size={15} strokeWidth={2.5} />Connected</span>
                      : !(p === 'bluesky' && form) && <button type="button" className={`${secondary} flex-shrink-0`} disabled={!!going} onClick={() => connect(p)}>{going === p ? 'Opening...' : renew ? 'Reconnect' : 'Connect'}</button>}
                  </div>
                  {p === 'bluesky' && form && mine.length === 0 && (
                    <Bluesky token={token} onCancel={() => setForm(false)} onConnected={() => { setForm(false); setJustNow('bluesky'); router.refresh() }} />
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-gray-600 dark:text-gray-300">
            Connecting lets {from} post to that account. Only do it if you know them and asked for this. You can take it back at any time in that platform&apos;s own settings, under connected apps.
          </p>
        </section>

        {waiting.length === 0 && postsSection}

        <footer className="text-xs text-gray-600 dark:text-gray-300 border-t border-theme pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
          This page is private to you, so don&apos;t share its address. It runs on {footer}.
        </footer>
      </div>
    </main>
  )
}
