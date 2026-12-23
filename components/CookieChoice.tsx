'use client'
import { setConsent } from '@/lib/cookie-consent'

/** Brings the cookie banner back, so an answer can be changed as easily as it was given. */
export default function CookieChoice() {
  return (
    <button type="button" onClick={() => setConsent(null)} className="tap mt-3 inline-flex min-h-11 items-center rounded-xl border border-gray-300 dark:border-gray-600 px-4 text-sm font-semibold text-gray-900 dark:text-gray-100">
      Change my cookie answer
    </button>
  )
}
