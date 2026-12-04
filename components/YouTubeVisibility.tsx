'use client'

import { useI18n } from '@/contexts/I18nContext'
import { YOUTUBE_PRIVACY, YOUTUBE_PRIVACY_LABELS, MAX_TITLE, youtubeTitle, type YouTubePrivacy } from '@/lib/youtube'
import { YOUTUBE_LIMIT_NOTE } from '@/lib/youtube-limits'

/** YouTube's Terms of Service, desktop and mobile addresses, as API Services Terms 9.1 gives them. */
const TERMS_DESKTOP = 'https://www.youtube.com/t/terms'
const TERMS_MOBILE = 'http://m.youtube.com/terms'

const AUDIENCE: { value: boolean | null; label: string }[] = [
  { value: null,  label: "My channel's setting" },
  { value: false, label: 'No, not made for kids' },
  { value: true,  label: 'Yes, made for kids' },
]

const choice = (selected: boolean) =>
  `min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all ${
    selected
      ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
      : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-gray-400'
  }`

/**
 * What a YouTube upload needs from the person, shown in Compose whenever
 * YouTube is ticked. Saved with the post (posts.metadata).
 *
 * - Title and visibility: YouTube's rules for apps that upload ask that the
 *   person sets both (Required Minimum Functionality, Developer Policies
 *   III.E.4), and that the channel is named.
 * - Made for kids, and the certification line before upload: API Services
 *   Terms 9.1. The line is quoted from YouTube, so change it only when they do.
 * - The upload limits are SocialMate's, and say so (lib/youtube-limits.ts).
 */
export default function YouTubeVisibility({
  value,
  onChange,
  channelName,
  content,
  title,
  onTitleChange,
  madeForKids,
  onMadeForKidsChange,
}: {
  value: YouTubePrivacy
  onChange: (next: YouTubePrivacy) => void
  /** The connected channel, when there is exactly one to name. */
  channelName?: string | null
  /** The post's text: the description, and the title when none is typed. */
  content: string
  title: string
  onTitleChange: (next: string) => void
  /** null leaves the channel's own setting in place. */
  madeForKids: boolean | null
  onMadeForKidsChange: (next: boolean | null) => void
}) {
  const { t } = useI18n()
  const [certifyBefore, certifyAfter = ''] = t('app_compose.youtube_certify').split('{url}')

  return (
    <div className="bg-surface border border-theme rounded-xl px-4 py-3 space-y-3">
      <div>
        <label htmlFor="youtube-title" className="text-xs font-bold text-gray-700 dark:text-gray-200">
          YouTube title
          {channelName ? (
            <span className="font-semibold text-gray-500 dark:text-gray-400"> · uploads to {channelName}</span>
          ) : null}
        </label>
        <input
          id="youtube-title"
          type="text"
          value={title}
          onChange={e => onTitleChange(e.target.value)}
          maxLength={MAX_TITLE}
          placeholder={content.trim() ? youtubeTitle(content) : 'Your first line'}
          style={{ fontSize: '16px' }}
          className="mt-1.5 w-full min-h-[44px] px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:border-gray-400"
        />
        <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
          {/[<>]/.test(title)
            ? "YouTube doesn't allow < or > in a title."
            : 'Leave it empty to use your first line. Your whole post is the description.'}
          {/[<>]/.test(content) ? ' YouTube doesn’t take < or >, so they are left out of the description.' : ''}
        </p>
      </div>

      <div>
        <p id="youtube-visibility-label" className="text-xs font-bold text-gray-700 dark:text-gray-200">
          Who can watch it on YouTube
        </p>
        <div role="radiogroup" aria-labelledby="youtube-visibility-label" className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {YOUTUBE_PRIVACY.map(option => {
            const selected = option === value
            const { label, hint } = YOUTUBE_PRIVACY_LABELS[option]
            return (
              <button key={option} type="button" role="radio" aria-checked={selected} onClick={() => onChange(option)} className={choice(selected)}>
                <span className="block text-xs font-bold">{label}</span>
                <span className="block text-[11px] text-gray-500 dark:text-gray-400">{hint}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <p id="youtube-audience-label" className="text-xs font-bold text-gray-700 dark:text-gray-200">
          Is it made for kids?
        </p>
        <div role="radiogroup" aria-labelledby="youtube-audience-label" className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {AUDIENCE.map(option => {
            const selected = option.value === madeForKids
            return (
              <button key={String(option.value)} type="button" role="radio" aria-checked={selected} onClick={() => onMadeForKidsChange(option.value)} className={choice(selected)}>
                <span className="block text-xs font-bold">{option.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="text-[11px] leading-relaxed text-gray-500 dark:text-gray-400 space-y-1">
        <p>
          {certifyBefore}
          <a href={TERMS_DESKTOP} target="_blank" rel="noopener noreferrer" className="hidden sm:inline underline break-words">{TERMS_DESKTOP}</a>
          <a href={TERMS_MOBILE} target="_blank" rel="noopener noreferrer" className="sm:hidden underline break-words">{TERMS_MOBILE}</a>
          {certifyAfter}
        </p>
        <p>{t('app_compose.youtube_certify_means')}</p>
        <p>{YOUTUBE_LIMIT_NOTE}</p>
      </div>
    </div>
  )
}
