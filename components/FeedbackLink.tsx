'use client'
import { useEffect } from 'react'
import { addFeedbackLink, openFeedback } from '@/lib/feedback-link'

/** Feedback as a line in the page. The floating button hides while this is up. */
export default function FeedbackLink() {
  useEffect(() => addFeedbackLink(), [])
  return (
    <div className="flex justify-center px-4 py-2">
      <button
        type="button"
        onClick={openFeedback}
        className="min-h-[44px] px-3 text-xs text-ink-muted hover:text-ink-high transition-colors"
      >
        Something not working? <span className="underline underline-offset-2 font-semibold">Tell us</span>
      </button>
    </div>
  )
}
