'use client'
import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import { PartyPopper, XCircle } from 'lucide-react'

function InviteInner() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get('token')

  const [status, setStatus] = useState<'loading' | 'ready' | 'accepting' | 'success' | 'error'>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [wrongAccount, setWrongAccount] = useState(false)
  const [user, setUser] = useState<any>(null)
  const loginForInvite = `/login?redirect=/invite?token=${token}`

  // /login sends a signed-in visitor straight on, so sign out first. Local
  // scope: only this browser, not their other devices.
  const switchAccount = async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) console.warn('[invite] sign out failed:', error.message)
    window.location.assign(loginForInvite)
  }

  useEffect(() => {
    const check = async () => {
      if (!token) { setStatus('error'); setErrorMsg('Invalid invite link'); return }
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)
      setStatus('ready')
    }
    check()
  }, [token])

  const handleAccept = async () => {
    if (!user) {
      router.push(loginForInvite)
      return
    }
    setStatus('accepting')
    const res = await fetch('/api/team/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
    // The session ran out, or the two-factor code is still owed: /login handles both.
    if (res.status === 401) {
      window.location.assign(loginForInvite)
      return
    }
    const data = await res.json()
    if (!res.ok) {
      setStatus('error')
      setWrongAccount(data.code === 'email_mismatch')
      setErrorMsg(data.error || 'Something went wrong')
      return
    }
    setStatus('success')
    setTimeout(() => router.push('/dashboard'), 2000)
  }

  return (
    <div className="min-h-dvh bg-theme flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl border border-theme p-8 max-w-md w-full text-center shadow-sm">

        {status === 'loading' && (
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black dark:border-amber-500 mx-auto" />
        )}

        {status === 'ready' && (
          <>
            <img src="/logo.png" alt="SocialMate" className="w-16 h-16 rounded-2xl mx-auto mb-6" />
            <h1 className="text-2xl font-extrabold mb-2">You're invited!</h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm mb-6 leading-relaxed">
              {user
                ? 'Accept this invitation to join the workspace as a team member.'
                : 'Sign in or create an account to accept this invitation.'}
            </p>
            {user && (
              <p className="text-xs text-gray-400 dark:text-gray-500 mb-6">
                Accepting as <span className="font-semibold text-gray-700 dark:text-gray-300">{user.email}</span>
              </p>
            )}
            <button onClick={handleAccept}
              className="w-full bg-black text-white font-bold py-3 rounded-xl hover:opacity-80 transition-all text-sm">
              {user ? 'Accept Invitation' : 'Sign in to Accept'}
            </button>
          </>
        )}

        {status === 'accepting' && (
          <>
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black dark:border-amber-500 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400 text-sm">Accepting invitation...</p>
          </>
        )}

        {status === 'success' && (
          <>
            <PartyPopper className="w-9 h-9 mx-auto mb-4 text-amber-500" strokeWidth={1.5} />
            <h2 className="text-xl font-extrabold mb-2">You're in!</h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm">Redirecting you to the dashboard...</p>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle className="w-9 h-9 mx-auto mb-4 text-red-400" strokeWidth={1.5} />
            <h2 className="text-xl font-extrabold mb-2">{wrongAccount ? 'Wrong account' : 'Invalid Invite'}</h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm mb-6">{errorMsg}</p>
            {wrongAccount ? (
              <button onClick={switchAccount} className="tap text-sm font-semibold text-black dark:text-white underline">
                Sign in with a different account
              </button>
            ) : (
              <Link href={user ? '/dashboard' : '/login'} className="text-sm font-semibold text-black dark:text-white underline">
                {user ? 'Go to your dashboard' : 'Go to login'}
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default function InvitePage() {
  return (
    <Suspense fallback={
      <div className="min-h-dvh bg-theme flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black dark:border-amber-500" />
      </div>
    }>
      <InviteInner />
    </Suspense>
  )
}