'use client'
import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink } from 'lucide-react'

type Shared = { url: string; from: string; approvals: boolean }
const field = 'w-full min-h-11 px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-transparent focus:outline-none focus:border-gray-400'
const quiet = 'min-h-11 px-4 border border-gray-200 dark:border-gray-700 text-xs font-bold rounded-xl hover:border-gray-400 transition-all disabled:opacity-40 inline-flex items-center gap-1.5'

/** The owner's side of a client's own page (lib/client-link.ts), on the workspace's settings. */
export default function ClientPageCard({ workspaceId, clientName }: { workspaceId: string; clientName: string }) {
  const [shared, setShared] = useState<Shared | null | undefined>(undefined)
  const [from, setFrom]     = useState('')
  const [busy, setBusy]     = useState(false)
  const [error, setError]   = useState<string | null>(null)
  const [copied, setCopied] = useState<'link' | 'message' | null>(null)
  const [confirm, setConfirm] = useState<'fresh' | 'off' | null>(null)

  const ask = async (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', body: Record<string, unknown> = {}) => {
    setBusy(true); setError(null)
    try {
      const res = method === 'GET'
        ? await fetch(`/api/workspaces/client-link?workspaceId=${encodeURIComponent(workspaceId)}`)
        : await fetch('/api/workspaces/client-link', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspaceId, ...body }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(data.error || 'Something went wrong. Try again in a moment.'); return }
      setShared(data.link ?? null)
      if (data.link) setFrom(data.link.from)
      setConfirm(null)
    } catch {
      setError('Could not reach SocialMate. Check your connection and try again.')
    } finally { setBusy(false) }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per workspace
  useEffect(() => { ask('GET') }, [workspaceId])

  const message = shared
    ? `Hi! This is your private page: ${shared.url}\n\nYou can connect your accounts there, so I never need your passwords.${shared.approvals ? ' Your posts wait there for your okay before they go out.' : ''} There is nothing to sign up for.`
    : ''
  const copy = async (what: 'link' | 'message') => {
    try { await navigator.clipboard.writeText(what === 'link' ? shared!.url : message); setCopied(what); setTimeout(() => setCopied(null), 2000) }
    catch { setError('Your browser would not copy it. Select the text and copy it by hand.') }
  }

  return (
    <div className="bg-surface border border-theme rounded-2xl p-5 md:p-6">
      <h2 className="text-sm font-extrabold mb-1">A page for {clientName}</h2>
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 leading-relaxed">
        One private link. Your client connects their own accounts there, so you never ask for a password, and can approve posts before they go out. They don&apos;t need a SocialMate account.
      </p>
      {error && <p role="alert" className="mb-4 text-xs font-semibold text-red-600 dark:text-red-400">{error}{shared === undefined && <button type="button" onClick={() => ask('GET')} className="ml-2 underline">Try again</button>}</p>}

      {shared === undefined ? (!error && <div className="h-24 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" />) : (
        <>
          <label htmlFor="client-from" className="text-xs font-bold text-gray-500 uppercase tracking-wide block mb-1.5">Name your client knows you by</label>
          <div className="flex gap-2 mb-5">
            <input id="client-from" value={from} onChange={e => setFrom(e.target.value)} maxLength={80} placeholder="Your name or agency" className={field} />
            {shared
              ? from.trim() && from.trim() !== shared.from && <button type="button" disabled={busy} onClick={() => ask('PATCH', { from })} className={quiet}>Save</button>
              : <button type="button" disabled={busy || !from.trim()} onClick={() => ask('POST', { from })} className="min-h-11 px-5 bg-black text-white text-sm font-bold rounded-xl hover:opacity-80 transition-all disabled:opacity-40 whitespace-nowrap">Make the link</button>}
          </div>

          {shared && (
            <>
              <input readOnly aria-label="Your client's link" value={shared.url} onFocus={e => e.target.select()} className={`${field} mb-2`} />
              <div className="flex gap-2 flex-wrap mb-6">
                <button type="button" onClick={() => copy('link')} className={quiet}>{copied === 'link' ? <Check size={14} /> : <Copy size={14} />}{copied === 'link' ? 'Copied' : 'Copy link'}</button>
                <button type="button" onClick={() => copy('message')} className={quiet}>{copied === 'message' ? <Check size={14} /> : <Copy size={14} />}{copied === 'message' ? 'Copied' : 'Copy a message to send'}</button>
                <a href={shared.url} target="_blank" rel="noopener noreferrer" className={quiet}><ExternalLink size={14} />See it</a>
              </div>

              <label className="flex items-start gap-3 cursor-pointer mb-6">
                <input type="checkbox" checked={shared.approvals} disabled={busy} onChange={e => ask('PATCH', { approvals: e.target.checked })} className="mt-0.5 w-5 h-5 accent-black dark:accent-amber-500 flex-shrink-0" />
                <span>
                  <span className="block text-sm font-bold">{clientName} approves posts first</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">
                    Posts from Compose, Bulk Scheduler and Smart Queue wait for their okay. You can still approve one yourself on Approvals. Video Studio uploads, campaigns and automations are not held. Your client isn&apos;t emailed, so send them the link when something is ready.
                  </span>
                </span>
              </label>

              <div className="border-t border-theme pt-4">
                {confirm ? (
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs text-gray-600 dark:text-gray-300 w-full">The link you sent stops working. Connected accounts stay connected.{confirm === 'off' && shared.approvals ? ' New posts stop waiting; the ones already waiting stay on Approvals.' : ''}</p>
                    <button type="button" disabled={busy} onClick={() => confirm === 'fresh' ? ask('POST', { fresh: true }) : ask('DELETE')} className={quiet}>{confirm === 'fresh' ? 'Make a new link' : 'Turn it off'}</button>
                    <button type="button" disabled={busy} onClick={() => setConfirm(null)} className={quiet}>Keep it</button>
                  </div>
                ) : (
                  <div className="flex gap-4 text-xs font-bold text-gray-500 dark:text-gray-400">
                    <button type="button" onClick={() => setConfirm('fresh')} className="min-h-11 underline underline-offset-2">Replace the link</button>
                    <button type="button" onClick={() => setConfirm('off')} className="min-h-11 underline underline-offset-2">Turn it off</button>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
