'use client'

import { YOUTUBE_PRIVACY, YOUTUBE_PRIVACY_LABELS, type YouTubePrivacy } from '@/lib/youtube'

/**
 * Who can watch the YouTube upload: Public, Unlisted or Private (Nov 28, 2026).
 *
 * YouTube's Developer Policies (III.E.4) require any app that uploads to
 * "clearly display an option for the user to choose" one of the three, and to
 * identify the channel the upload goes to. Shown in Compose whenever YouTube
 * is ticked. The choice is saved with the post (posts.metadata.youtube_privacy).
 */
export default function YouTubeVisibility({
  value,
  onChange,
  channelName,
}: {
  value: YouTubePrivacy
  onChange: (next: YouTubePrivacy) => void
  /** The connected channel, when there is exactly one to name. */
  channelName?: string | null
}) {
  return (
    <div className="bg-surface border border-theme rounded-xl px-4 py-3">
      <p id="youtube-visibility-label" className="text-xs font-bold text-gray-700 dark:text-gray-200">
        Who can watch it on YouTube
        {channelName ? (
          <span className="font-semibold text-gray-500 dark:text-gray-400"> · uploads to {channelName}</span>
        ) : null}
      </p>
      <div
        role="radiogroup"
        aria-labelledby="youtube-visibility-label"
        className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2"
      >
        {YOUTUBE_PRIVACY.map(option => {
          const selected = option === value
          const { label, hint } = YOUTUBE_PRIVACY_LABELS[option]
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option)}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all ${
                selected
                  ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                  : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-gray-400'
              }`}
            >
              <span className="block text-xs font-bold">{label}</span>
              <span className="block text-[11px] text-gray-500 dark:text-gray-400">{hint}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
