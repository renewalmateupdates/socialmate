'use client'
import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import {
  loadMessages,
  englishMessages,
  translate,
  detectLocale,
  localeFromPath,
  type Locale,
  type Messages,
} from '@/lib/i18n'
import { supabase } from '@/lib/supabase'

interface I18nContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: string, params?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: (key) => key,
})

export function I18nProvider({ children }: { children: ReactNode }) {
  // The first render has to be the one the server made, or React throws the whole page
  // away and draws it again. The server knows the address and nothing about this browser,
  // so a saved choice and the browser's own language are read right after it.
  const fromPath = localeFromPath(usePathname() ?? '')
  const [locale, setLocaleState] = useState<Locale>(fromPath ?? 'en')
  // Start with English — non-English bundles load async after mount.
  const [messages, setMessages] = useState<Messages>(englishMessages)

  useEffect(() => {
    const here = detectLocale()
    // English is already on the page. Any other language brings its words with it.
    if (here !== 'en') {
      loadMessages(here).then(words => { setLocaleState(here); setMessages(words) })
    }

    // Also sync with DB preference for logged-in users (non-blocking).
    // A locale already saved on this device (localStorage) reflects the user's
    // most recent choice (e.g. switched language on the public site right before
    // logging in) and takes priority over a possibly-stale DB value. In that
    // case, push the local choice up to the DB instead of pulling the DB down.
    let hasLocalPref = false
    try {
      hasLocalPref = !!localStorage.getItem('sm_locale')
    } catch {}

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase
        .from('user_settings')
        .select('locale')
        .eq('user_id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (!data?.locale) return
          const dbLocale = data.locale as Locale
          if (dbLocale === here) return

          if (hasLocalPref) {
            // Local choice wins — sync it up to the DB (non-fatal)
            supabase
              .from('user_settings')
              .upsert({ user_id: user.id, locale: here }, { onConflict: 'user_id' })
              .then(() => {})
          } else {
            // No local preference yet (fresh device) — adopt the DB value
            setLocaleState(dbLocale)
            persistLocale(dbLocale)
            loadMessages(dbLocale).then(setMessages)
          }
        })
    })
  }, [])

  const setLocale = useCallback(async (newLocale: Locale) => {
    setLocaleState(newLocale)
    persistLocale(newLocale)
    const msgs = await loadMessages(newLocale)
    setMessages(msgs)
    // Persist to DB (non-fatal if fails)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase
          .from('user_settings')
          .upsert({ user_id: user.id, locale: newLocale }, { onConflict: 'user_id' })
      }
    } catch {}
  }, [])

  const t = useCallback((key: string, params?: Record<string, string | number>) => translate(key, messages, params), [messages])

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  return useContext(I18nContext)
}

/** Save locale to both localStorage and a cookie (cookie allows server-side reads in API routes). */
function persistLocale(locale: Locale) {
  try {
    localStorage.setItem('sm_locale', locale)
    // 1-year cookie, readable by Next.js API routes for Stripe checkout locale
    document.cookie = `sm_locale=${locale}; path=/; max-age=31536000; SameSite=Lax`
  } catch {}
}
