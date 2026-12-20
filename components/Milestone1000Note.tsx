'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import Tomo from '@/components/Tomo'
import { useI18n } from '@/contexts/I18nContext'
import { track } from '@/lib/analytics'
import { MILESTONE_1000_ENDS, milestone1000Live } from '@/lib/milestone-1000'

// The Dashboard's note about pull request #1,000, pointing at /milestones.
// Gone for good once dismissed or tapped, and on its own after
// MILESTONE_1000_ENDS. Shown after mount, like the other Dashboard notes.
const KEY = 'sm_milestone_1000_done'

export default function Milestone1000Note() {
  const { t } = useI18n()
  const [show, setShow] = useState(false)

  useEffect(() => {
    try {
      if (!milestone1000Live() || localStorage.getItem(KEY)) return
      setShow(true)
    } catch { /* storage blocked: stay hidden */ }
  }, [])

  const done = () => {
    try { localStorage.setItem(KEY, '1') } catch {}
    setShow(false)
  }

  if (!show) return null

  return (
    <div className="relative flex items-center gap-3 rounded-2xl border border-amber/30 bg-amber/[0.06] px-4 py-3 mb-4" data-ends={MILESTONE_1000_ENDS}>
      <Tomo name="celebrating" size={44} />
      <div className="flex-1 min-w-0 pr-8">
        <p className="text-sm font-semibold text-theme">{t('app_dashboard.milestone_title')}</p>
        <p className="mt-0.5 text-xs text-app-ink">{t('app_dashboard.milestone_body')}</p>
        <Link
          href="/milestones"
          onClick={() => { track('milestone_note_clicked', { from: 'dashboard' }); done() }}
          className="mt-1 inline-flex min-h-[44px] items-center text-xs font-semibold text-amber-ink hover:underline"
        >
          {t('app_dashboard.milestone_cta')} →
        </Link>
      </div>
      <button
        type="button"
        onClick={done}
        aria-label={t('app_common.close')}
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center text-app-faint hover:text-theme"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
