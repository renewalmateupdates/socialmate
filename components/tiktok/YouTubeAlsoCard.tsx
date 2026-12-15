'use client'

import YouTubeVisibility from '@/components/YouTubeVisibility'
import { SHORTS_MAX_SECONDS, type YouTubeCrossPost } from '@/lib/tiktok-youtube'
import type { YouTubePrivacy } from '@/lib/youtube'

export type YouTubeAlsoProps = {
  /** null while the connection is being looked up. */
  connected: boolean | null
  on: boolean
  setOn: (v: boolean) => void
  details: YouTubeCrossPost
  setDetails: (fn: (prev: YouTubeCrossPost) => YouTubeCrossPost) => void
  /** What YouTube will read as the description. */
  content: string
  /** Why this video can't go to YouTube (size, format), or null. */
  problem: string | null
  videoSeconds: number
  mode: 'now' | 'schedule' | 'drafts'
}

/**
 * TikTok Studio's "Also post to YouTube Shorts" (lib/tiktok-youtube.ts).
 * Inside a `dark` wrapper: Studio is always dark, and YouTubeVisibility is
 * shared with Compose, which follows the app's theme.
 */
export default function YouTubeAlsoCard(p: YouTubeAlsoProps) {
  if (p.connected === null) return null
  // A TikTok draft is finished by hand in the TikTok app, so there is no
  // time to match. Post now or Schedule carry YouTube with them.
  if (p.mode === 'drafts') return null

  if (!p.connected) {
    return (
      <div className="rounded-xl border border-edge bg-raised/40 px-3 py-2.5 text-xs text-ink-muted">
        <span className="font-semibold text-ink-high">Post this to YouTube Shorts too.</span>{' '}
        Connect YouTube once and every video here can go to both, from one upload.{' '}
        {/* A new tab, as /accounts does: the video stays loaded here, and this
            card checks again when the tab comes back into focus. */}
        <a href="/api/accounts/youtube/connect" target="_blank" rel="noopener" className="font-bold text-[#fe2c55] underline underline-offset-2">Connect YouTube</a>
      </div>
    )
  }

  return (
    <div className="dark space-y-2">
      <label className="flex items-start gap-3 rounded-xl border border-edge bg-raised/40 px-3 py-2.5 cursor-pointer min-h-[44px]">
        <input
          type="checkbox"
          checked={p.on && !p.problem}
          disabled={!!p.problem}
          onChange={e => p.setOn(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#fe2c55]"
        />
        <span className="text-xs text-ink-muted">
          <span className="block font-bold text-ink-high">Also post to YouTube Shorts</span>
          {p.problem
            ? <span className="text-amber">{p.problem}</span>
            : p.mode === 'schedule'
              ? 'Same video, same time. One upload, two platforms.'
              : 'Same video, posted to YouTube right after TikTok. One upload, two platforms.'}
          {!p.problem && p.videoSeconds > SHORTS_MAX_SECONDS && (
            <span className="block text-amber">Over 3 minutes, so YouTube shows it as a regular video, not a Short.</span>
          )}
        </span>
      </label>
      {p.on && !p.problem && (
        <YouTubeVisibility
          value={p.details.privacy}
          onChange={(privacy: YouTubePrivacy) => p.setDetails(d => ({ ...d, privacy }))}
          content={p.content}
          title={p.details.title}
          onTitleChange={title => p.setDetails(d => ({ ...d, title }))}
          madeForKids={p.details.madeForKids}
          onMadeForKidsChange={madeForKids => p.setDetails(d => ({ ...d, madeForKids }))}
        />
      )}
    </div>
  )
}
