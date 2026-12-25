'use client'
import { useState } from 'react'
import { SUPPORT_MAILTO } from '@/lib/contact'

/** The answer of /api/stripe/checkout when it opened no payment page. */
export type PlanProblem = { error: string; billing?: boolean; ask?: string }

/** Why a plan button did not open Stripe, shown right where it was pressed, with the next step on it. */
export default function PlanNotice({ error, billing, ask }: PlanProblem) {
  const [problem, setProblem] = useState('')
  const openBilling = async () => {
    setProblem('')
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST' })
      const data = await res.json()
      if (data.url) window.location.assign(data.url)
      else setProblem(data.error || 'Your billing page did not open. Please try again.')
    } catch {
      setProblem('Network error. Please try again.')
    }
  }
  const action = 'inline-flex items-center min-h-[44px] font-bold underline underline-offset-2'
  return (
    <div role="alert" className="mt-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 pt-2.5 pb-1 text-left text-xs leading-relaxed text-amber-900 dark:text-amber-200 break-words">
      <p>{error}</p>
      {billing && <button type="button" onClick={openBilling} className={action}>Open billing</button>}
      {ask && <a href={`${SUPPORT_MAILTO}?subject=${encodeURIComponent(ask)}`} className={action}>Email us</a>}
      {problem && <p className="pb-1.5">{problem}</p>}
    </div>
  )
}
