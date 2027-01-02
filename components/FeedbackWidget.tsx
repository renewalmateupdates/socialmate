'use client'
import { SUPPORT_EMAIL } from '@/lib/contact'
import { hasFeedbackLink, onOpenFeedback, subscribeFeedbackLinks } from '@/lib/feedback-link'
import { useState, useEffect, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { Bug, HeartHandshake, Lightbulb, MessageCircle, X as CloseIcon } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

type FeedbackType = 'bug' | 'feature' | 'general'

const TYPES: { id: FeedbackType; label: string; icon: LucideIcon }[] = [
  { id: 'bug',     label: 'Bug',     icon: Bug },
  { id: 'feature', label: 'Idea',    icon: Lightbulb },
  { id: 'general', label: 'General', icon: MessageCircle },
]

export default function FeedbackWidget() {
  const [open, setOpen]         = useState(false)
  const [type, setType]         = useState<FeedbackType>('general')
  const [message, setMessage]   = useState('')
  const [email, setEmail]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [done, setDone]         = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [failed, setFailed]     = useState(false)
  const pathname = usePathname()
  // On a phone the trigger sits on top of the right edge of the primary
  // button on these pages, and on setup it covered the connect form's button.
  // Wider screens have room for both.
  const onAuthPage = pathname === '/login' || pathname === '/signup' || pathname === '/onboarding'
  // Compose pins its Post bar to the bottom of the screen, full width below
  // the desktop layout, where this button would cover its right-hand button.
  const onCompose = pathname === '/compose'
  // A client's page belongs to the agency that sent it, and its address is a key.
  const onClientPage = pathname?.startsWith('/client/') ?? false
  // A page with its own feedback link (Video Studio, once a video is in) has
  // no free corner for this button. See lib/feedback-link.ts.
  const inPage = useSyncExternalStore(subscribeFeedbackLinks, hasFeedbackLink, () => false)
  useEffect(() => onOpenFeedback(() => setOpen(true)), [])

  // Try to pre-fill email from Supabase session
  useEffect(() => {
    try {
      const rawSession = localStorage.getItem('supabase-session')
        || Object.keys(localStorage).reduce<string | null>((acc, k) => {
          if (k.includes('supabase') && k.includes('auth') && !acc) {
            return localStorage.getItem(k)
          }
          return acc
        }, null)
      if (rawSession) {
        const parsed = JSON.parse(rawSession)
        const e = parsed?.user?.email || parsed?.session?.user?.email
        if (e) { setEmail(e); setUserEmail(e) }
      }
    } catch { /* silent */ }
  }, [])

  const handleSubmit = async () => {
    if (!message.trim()) return
    setLoading(true)
    setFailed(false)
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, message, email: email.trim() || undefined }),
      })
      // fetch only throws when the network is down. A 500 resolves normally,
      // and this used to thank the sender for a message that was never saved.
      if (!res.ok) throw new Error(`feedback returned ${res.status}`)
      setDone(true)
      setMessage('')
      setTimeout(() => {
        setDone(false)
        setOpen(false)
      }, 2000)
    } catch (err) {
      console.error(err)
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setOpen(false)
    setDone(false)
  }

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-[60] bg-black/40"
          onClick={handleClose}
        />
      )}

      {/* Modal */}
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center px-4 pointer-events-none">
          <div
            className="w-full max-w-sm bg-white dark:bg-gray-800 rounded-2xl shadow-2xl p-6 pointer-events-auto"
            onClick={e => e.stopPropagation()}
          >
            {done ? (
              <div className="text-center py-6">
                <HeartHandshake className="w-9 h-9 mx-auto mb-3 text-amber-500" strokeWidth={1.5} />
                <p className="text-sm font-bold text-gray-900 dark:text-gray-100">Thanks! We read every message ✓</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Goes straight to the founder.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-5">
                  <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100">Send Feedback</p>
                  <button
                    onClick={handleClose}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-all w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
                    <CloseIcon size={16} strokeWidth={2} />
                  </button>
                </div>

                {/* TYPE SELECTOR */}
                <div className="flex gap-2 mb-4">
                  {TYPES.map(t => (
                    <button key={t.id} onClick={() => setType(t.id)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all border ${
                        type === t.id
                          ? 'bg-black dark:bg-white text-white dark:text-black border-black dark:border-white'
                          : 'border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-400'
                      }`}>
                      <t.icon size={13} strokeWidth={2} className="inline -mt-0.5 mr-1" /> {t.label}
                    </button>
                  ))}
                </div>

                <textarea
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  placeholder={
                    type === 'bug'     ? "What's broken? What did you expect?" :
                    type === 'feature' ? "What would make SocialMate better?" :
                    "Share anything on your mind..."
                  }
                  rows={4}
                  className="w-full text-sm border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-xl px-3 py-2.5 outline-none resize-none focus:border-gray-400 dark:focus:border-gray-400 transition-all placeholder:text-gray-300 dark:placeholder:text-gray-500 mb-3"
                />

                {/* Email */}
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  readOnly={!!userEmail}
                  placeholder="Your email (optional)"
                  className={`w-full text-sm border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-xl px-3 py-2.5 outline-none focus:border-gray-400 dark:focus:border-gray-400 transition-all mb-4 ${
                    userEmail ? 'bg-gray-50 dark:bg-gray-600 text-gray-400 dark:text-gray-500 cursor-not-allowed' : ''
                  }`}
                />

                <button
                  onClick={handleSubmit}
                  disabled={!message.trim() || loading}
                  className="w-full bg-amber text-void text-small font-semibold py-3 rounded-xl hover:bg-amber/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                  {loading ? 'Sending...' : 'Send Feedback →'}
                </button>

                {failed ? (
                  <p role="alert" className="text-xs text-red-500 text-center mt-2">
                    That did not send. Your message is still here, so try again, or email {SUPPORT_EMAIL}.
                  </p>
                ) : (
                  <p className="text-xs text-gray-300 dark:text-gray-500 text-center mt-2">
                    Goes straight to the founder
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Floating trigger button — bottom right */}
      <button
        onClick={() => setOpen(o => !o)}
        className={`fixed right-6 z-50 w-12 h-12 bg-panel border border-edge hover:border-edge-lit text-ink-muted hover:text-ink-high rounded-full shadow-lg transition-colors items-center justify-center bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] ${onAuthPage ? 'hidden md:flex' : inPage ? 'hidden' : onClientPage ? 'hidden' : onCompose ? 'hidden lg:flex' : 'flex'}`}
        title="Send feedback"
        aria-label="Send feedback">
        {open ? <CloseIcon size={20} strokeWidth={2} /> : <MessageCircle size={20} strokeWidth={2} />}
      </button>
    </>
  )
}
