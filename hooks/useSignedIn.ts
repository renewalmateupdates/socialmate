'use client'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'
import { hasSessionCookie } from '@/lib/account-first'

const never = () => () => {}

/**
 * Whether this visitor has an account, on pages that are the same for everyone.
 * Signed out in the server's HTML, then what the session cookie says, then what
 * Supabase says. A check that can't be made (offline) keeps the cookie's answer.
 */
export function useSignedIn(): boolean {
  const likely = useSyncExternalStore(never, () => hasSessionCookie(document.cookie), () => false)
  const [checked, setChecked] = useState<boolean | null>(null)
  useEffect(() => {
    if (!likely) return
    let left = false
    supabase.auth.getUser().then(({ data, error }) => {
      if (left) return
      if (data.user) setChecked(true)
      else if (!error || error.name === 'AuthSessionMissingError' || error.status === 401 || error.status === 403) setChecked(false)
      else console.warn('[signed-in] session check failed:', error.message)
    }).catch(e => console.warn('[signed-in] session check failed:', e))
    return () => { left = true }
  }, [likely])
  return checked ?? likely
}
