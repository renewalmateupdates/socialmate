'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, Copy, Download, Send } from 'lucide-react'

const isVideo = (url: string) => /\.(mp4|mov|webm)(\?|$)/i.test(url)
const main  = 'w-full min-h-12 px-5 inline-flex items-center justify-center gap-2 bg-black text-white dark:bg-white dark:text-black text-base font-bold rounded-xl hover:opacity-80 transition-all disabled:opacity-40'
const quiet = 'min-h-11 px-4 inline-flex items-center justify-center gap-2 border border-gray-300 dark:border-gray-600 text-sm font-bold rounded-xl hover:border-gray-500 transition-all disabled:opacity-40'

const fileName = (url: string, i: number, type: string) => {
  const ext = url.split(/[?#]/)[0].match(/\.([a-z0-9]{2,4})$/i)?.[1] ?? (type.split('/')[1] || 'jpg')
  return `instagram-${i + 1}.${ext.toLowerCase()}`
}

/** An hour from now, this evening, tomorrow at the same hour. Made when the list opens. */
function laterChoices(now: Date): { label: string; at: Date }[] {
  const hour = new Date(now.getTime() + 3_600_000), evening = new Date(now), tomorrow = new Date(now.getTime() + 86_400_000)
  evening.setHours(19, 0, 0, 0)
  return [{ label: 'In an hour', at: hour }, ...(evening.getTime() > now.getTime() + 2 * 3_600_000 ? [{ label: 'Tonight at 7', at: evening }] : []), { label: 'This time tomorrow', at: tomorrow }]
}

export default function RemindClient({ id, caption, media }: { id: string; caption: string; media: string[] }) {
  const [files, setFiles]   = useState<File[] | null>(null)
  const [noFiles, setNoFiles] = useState(media.length === 0)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy]     = useState<string | null>(null)
  const [note, setNote]     = useState<string | null>(null)
  const [later, setLater]   = useState<{ label: string; at: Date }[] | null>(null)
  const [done, setDone]     = useState<string | null>(null)
  const captionRef = useRef<HTMLTextAreaElement>(null)

  // Fetched before the press: a phone opens its share sheet only straight after a tap.
  useEffect(() => {
    if (media.length === 0) return
    let live = true
    Promise.all(media.map(async (url, i) => {
      const res = await fetch(url)
      if (!res.ok) throw new Error(String(res.status))
      const blob = await res.blob()
      return new File([blob], fileName(url, i, blob.type), { type: blob.type })
    })).then(f => { if (live) setFiles(f) }).catch(() => { if (live) setNoFiles(true) })
    return () => { live = false }
  }, [media])

  const canShare = files !== null && typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files })
  const many = media.length > 1, thing = media.some(isVideo) ? (many ? 'files' : 'video') : many ? 'pictures' : 'picture'

  const copy = async () => {
    try { await navigator.clipboard.writeText(caption); setCopied(true); return true }
    catch { captionRef.current?.focus(); captionRef.current?.select(); setNote('Your browser would not copy it. The caption is selected: press and hold it, then Copy.'); return false }
  }

  const share = async () => {
    setNote(null)
    // Not waited for: waiting would use up the tap the share sheet needs.
    navigator.clipboard?.writeText(caption).then(() => setCopied(true), () => {})
    try { await navigator.share({ files: files! }) }
    catch (err) { if ((err as Error).name !== 'AbortError') setNote(`Your phone would not open it. Save the ${thing} below, then open Instagram.`) }
  }

  const tell = async (action: 'posted' | 'later' | 'stop', said: string, at?: Date) => {
    setBusy(action); setNote(null)
    try {
      const res = await fetch(`/api/reminders/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...(at && { at: at.toISOString() }) }) })
      const data = await res.json().catch(() => ({}))
      if (res.ok) { setDone(said); return }
      setNote(data.error || 'That did not go through. Try again.')
    } catch { setNote('That did not go through. Check your connection and try again.') }
    setBusy(null)
  }

  if (done) {
    return (
      <main className="min-h-dvh bg-theme flex items-center justify-center p-6">
        <div role="status" className="max-w-md w-full bg-surface border border-theme rounded-2xl p-8 text-center">
          <Check size={34} strokeWidth={2.5} className="mx-auto mb-3 text-green-600" />
          <h1 className="text-xl font-extrabold mb-5">{done}</h1>
          <Link href="/queue" className={quiet}>Open the Queue</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-dvh bg-theme px-4 py-8">
      <div className="max-w-md mx-auto space-y-6 pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
        <h1 className="text-2xl font-extrabold tracking-tight">Post this on Instagram</h1>

        {media.length > 0 && (
          <div className={`grid gap-2 ${many ? 'grid-cols-2' : ''}`}>
            {media.map(url => isVideo(url)
              ? <video key={url} src={url} controls playsInline preload="metadata" className="w-full max-h-[22rem] rounded-xl bg-black" />
              // eslint-disable-next-line @next/next/no-img-element -- their own file, shown once
              : <img key={url} src={url} alt="Picture for this post" className="w-full max-h-[22rem] object-contain rounded-xl border border-theme" />)}
          </div>
        )}

        <div>
          <label htmlFor="caption" className="block text-sm font-bold mb-1.5">Caption</label>
          <textarea id="caption" ref={captionRef} readOnly value={caption} rows={Math.min(8, Math.max(3, Math.ceil(caption.length / 42) + (caption.match(/\n/g)?.length ?? 0)))}
            className="w-full px-3 py-2.5 text-base border border-gray-300 dark:border-gray-600 rounded-xl bg-surface focus:outline-none focus:border-gray-500 resize-none" />
          <button type="button" onClick={() => { setNote(null); copy() }} className={`${quiet} mt-2`}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Caption copied' : 'Copy caption'}</button>
        </div>

        {note && <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-400">{note}</p>}

        {canShare ? (
          <div>
            <button type="button" onClick={share} className={main}><Send size={18} />Send to Instagram</button>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Choose Instagram in the list your phone shows. The caption is copied for you, so paste it there.</p>
          </div>
        ) : files === null && !noFiles ? (
          <button type="button" disabled className={main}>Getting your {thing} ready...</button>
        ) : (
          <div className="space-y-2">
            {media.map((url, i) => <a key={url} href={files ? undefined : url} target="_blank" rel="noopener noreferrer" className={main}
              onClick={e => { if (!files) return; e.preventDefault(); const u = URL.createObjectURL(files[i]), a = document.createElement('a'); a.href = u; a.download = files[i].name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10_000) }} role="button"><Download size={18} />Save the {many ? `${isVideo(url) ? 'video' : 'picture'} (${i + 1})` : thing}</a>)}
            <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer" className={`${quiet} w-full`}>Open Instagram</a>
            <p className="text-sm text-gray-600 dark:text-gray-300">This is easiest on your phone, where it opens in Instagram directly.</p>
          </div>
        )}

        <div className="border-t border-theme pt-5 space-y-3">
          <button type="button" disabled={!!busy} onClick={() => tell('posted', 'Marked as posted. Nice work!')} className={`${quiet} w-full`}><Check size={16} />{busy === 'posted' ? 'Saving...' : 'I posted it'}</button>
          {later ? (
            <div className="grid gap-2">
              {later.map(c => <button key={c.label} type="button" disabled={!!busy} onClick={() => tell('later', `We'll remind you again: ${c.at.toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}.`, c.at)} className={quiet}>{c.label}</button>)}
            </div>
          ) : (
            <div className="flex flex-wrap gap-x-5 text-sm font-semibold text-gray-600 dark:text-gray-300">
              <button type="button" onClick={() => setLater(laterChoices(new Date()))} className="min-h-11 underline underline-offset-2">Remind me later</button>
              <Link href={`/compose?draft=${id}`} className="min-h-11 inline-flex items-center underline underline-offset-2">Edit it</Link>
              <button type="button" disabled={!!busy} onClick={() => tell('stop', 'Kept in your drafts.')} className="min-h-11 underline underline-offset-2">Skip it</button>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
