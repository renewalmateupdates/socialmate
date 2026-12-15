'use client'
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '@/contexts/I18nContext'
import { isAndroidApp } from '@/lib/native-app'
import { track } from '@/lib/analytics'

// Asks people already using SocialMate in an Android browser to join the Play
// closed test (a Reddit suggestion, Dec 15, 2026: users who already rely on the
// web app stay opted in for Play's 14 days; strangers from tester swaps don't).
// Never shown inside the Android app itself, and gone for good once dismissed
// or tapped. Free: no email, no request.
export const ANDROID_TESTERS_GROUP = 'https://groups.google.com/g/socialmate-testers'
const KEY = 'sm_android_beta_note_done'

export default function AndroidBetaNote({ from }: { from: 'dashboard' | 'studio' }) {
  const { t } = useI18n()
  const [show, setShow] = useState(false)

  useEffect(() => {
    try {
      const ua = navigator.userAgent
      if (!/Android/i.test(ua) || isAndroidApp(ua, window)) return
      if (localStorage.getItem(KEY)) return
      setShow(true)
    } catch { /* storage blocked: stay hidden */ }
  }, [])

  const done = () => {
    try { localStorage.setItem(KEY, '1') } catch {}
    setShow(false)
  }

  if (!show) return null

  return (
    <div className="relative flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 mb-4 text-sm">
      <div className="flex-1 min-w-0 pr-6">
        <p className="font-semibold text-emerald-700 dark:text-emerald-300">{t('app_dashboard.android_beta_title')}</p>
        <p className="mt-1 text-xs text-gray-700 dark:text-gray-300">{t('app_dashboard.android_beta_body')}</p>
        <a
          href={ANDROID_TESTERS_GROUP}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => { track('android_beta_clicked', { from }); done() }}
          className="mt-2 inline-flex min-h-[44px] items-center rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white"
        >
          {t('app_dashboard.android_beta_cta')} →
        </a>
      </div>
      <button
        type="button"
        onClick={done}
        aria-label={t('app_dashboard.android_beta_dismiss')}
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center text-gray-500"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
