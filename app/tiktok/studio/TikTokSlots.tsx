'use client'

/**
 * TikTok slots in Studio: plan a TikTok's caption and time before the video
 * exists, then add the video later (lib/tiktok-slots.ts says why). The planner
 * replaces the empty stage while it is open; the list sits under the stage's
 * buttons, so a slot's "Add your video" is the first thing a returning
 * creator sees.
 */
import { useState } from 'react'
import { CalendarClock, Trash2, Video } from 'lucide-react'
import { TIKTOK_CAPTION_MAX } from '@/lib/tiktok-studio'
import { SLOT_REMINDER_LEAD_MS, slotState } from '@/lib/tiktok-slots'

export type TiktokSlot = {
  id: string
  caption: string
  scheduled_at: string
  workspace_id: string | null
  missed: boolean
}

function localInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** A week from now, on the hour: after a post, the same slot next week. */
export function slotTimeNextWeek(now: Date = new Date()): string {
  const d = new Date(now)
  d.setDate(d.getDate() + 7)
  d.setMinutes(0, 0, 0)
  return localInputValue(d)
}

/** Tomorrow at 6 PM local: a sensible first guess people can change. */
function defaultSlotTime(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(18, 0, 0, 0)
  return localInputValue(d)
}

export function formatSlotTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

const REMINDER_HOURS = Math.round(SLOT_REMINDER_LEAD_MS / 3_600_000)

export function SlotPlanner({ workspaceId, onSaved, onCancel, initialAt, from, heading }: {
  workspaceId: string | null
  /** Prefilled time (datetime-local text); tomorrow at 6 PM when absent. */
  initialAt?: string
  /** Where the planner was opened, recorded with tiktok_slot_saved. */
  from?: string
  heading?: string
  onSaved: (slot: TiktokSlot) => void
  onCancel: () => void
}) {
  const [caption, setCaption] = useState('')
  const [at, setAt] = useState(() => initialAt ?? defaultSlotTime())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setError(null)
    if (!caption.trim()) { setError('Write the caption first. You can change it when you add the video.'); return }
    if (!at) { setError('Pick when it should go out.'); return }
    setSaving(true)
    try {
      const res = await fetch('/api/tiktok/slots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // datetime-local is wall-clock text; new Date reads it as local time.
        body: JSON.stringify({ caption, scheduled_at: new Date(at).toISOString(), workspace_id: workspaceId, from }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.slot) { setError(String(data.error || 'Could not save that. Try again.')); return }
      onSaved(data.slot as TiktokSlot)
    } catch {
      setError('Could not reach SocialMate. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    // mb-20: room on phones, where the feedback button sits bottom right.
    <div className="w-full max-w-md mx-auto mb-20 lg:mb-0 rounded-2xl border border-edge bg-panel p-5 text-left">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#fe2c55] mb-2">Plan a TikTok</p>
      <h2 className="text-xl font-extrabold text-ink-high leading-tight">{heading ?? 'Caption and time now, video later'}</h2>
      <p className="mt-2 text-sm text-ink-muted">
        TikTok only posts with a video, so this waits for yours. We&apos;ll remind you {REMINDER_HOURS} hours before if it
        still needs one. Nothing goes to TikTok without a video.
      </p>

      <label htmlFor="slot-caption" className="block mt-5 text-xs font-semibold text-ink-high">Caption</label>
      <textarea
        id="slot-caption"
        value={caption}
        onChange={e => setCaption(e.target.value.slice(0, TIKTOK_CAPTION_MAX))}
        rows={4}
        placeholder="What's the video about? Hashtags work here too."
        className="mt-1.5 w-full rounded-xl border border-edge bg-void px-3 py-2.5 text-base md:text-sm text-ink-high placeholder:text-ink-faint focus:outline-none focus:border-[#fe2c55]/60"
      />
      <p className="mt-1 text-right text-[11px] text-ink-faint">{caption.length} / {TIKTOK_CAPTION_MAX.toLocaleString('en-US')}</p>

      <label htmlFor="slot-time" className="block mt-3 text-xs font-semibold text-ink-high">When it goes out</label>
      <input
        id="slot-time"
        type="datetime-local"
        value={at}
        onChange={e => setAt(e.target.value)}
        className="mt-1.5 w-full min-h-[44px] rounded-xl border border-edge bg-void px-3 py-2 text-base md:text-sm text-ink-high focus:outline-none focus:border-[#fe2c55]/60 [color-scheme:dark]"
      />
      <p className="mt-1.5 text-[11px] text-ink-faint">You&apos;ll pick who can see it when you add the video.</p>

      {error && <p role="alert" className="mt-3 text-sm text-alert">{error}</p>}

      <div className="mt-5 flex gap-2">
        <button
          onClick={save}
          disabled={saving}
          className="flex-1 min-h-[48px] rounded-xl bg-[#fe2c55] text-white text-sm font-bold hover:brightness-110 disabled:opacity-60 transition-all"
        >
          {saving ? 'Saving…' : 'Save for later'}
        </button>
        <button
          onClick={onCancel}
          className="min-h-[48px] px-4 rounded-xl border border-edge text-sm font-semibold text-ink-muted hover:text-ink-high hover:border-edge-lit transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

export function SlotList({ slots, justSaved, onAddVideo, onDelete }: {
  slots: TiktokSlot[]
  justSaved: string | null
  onAddVideo: (slot: TiktokSlot) => void
  onDelete: (slot: TiktokSlot) => void
}) {
  // Read once per mount: a slot's state is a hint, and the list reloads after each post.
  const [now] = useState(() => Date.now())
  if (!slots.length) return null
  return (
    <div className="w-full max-w-md mx-auto text-left" onClick={e => e.stopPropagation()}>
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-faint mb-2">
        Waiting for a video ({slots.length})
      </p>
      <ul className="space-y-2">
        {slots.map(slot => {
          const state = slot.missed ? 'missed' : slotState(slot.scheduled_at, now)
          return (
            <li key={slot.id} className={`rounded-xl border bg-panel/90 p-3 ${state === 'missed' ? 'border-alert/40' : state === 'soon' ? 'border-amber/40' : 'border-edge'}`}>
              {justSaved === slot.id && (
                <p className="mb-2 text-xs font-semibold text-jade">
                  Saved. We&apos;ll remind you {REMINDER_HOURS} hours before if it still needs its video.
                </p>
              )}
              <p className="text-sm text-ink-high line-clamp-2 break-words">{slot.caption}</p>
              <p className={`mt-1 flex items-center gap-1.5 text-xs ${state === 'missed' ? 'text-alert' : state === 'soon' ? 'text-amber' : 'text-ink-muted'}`}>
                <CalendarClock size={12} strokeWidth={2} />
                {state === 'missed'
                  ? `Passed ${formatSlotTime(slot.scheduled_at)} with no video. Add it and pick a new time.`
                  : `${formatSlotTime(slot.scheduled_at)}${state === 'soon' ? ', soon' : ''}`}
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  onClick={() => onAddVideo(slot)}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#fe2c55] text-white text-sm font-bold hover:brightness-110 transition-all"
                >
                  <Video size={14} strokeWidth={2} /> Add your video
                </button>
                <button
                  onClick={() => onDelete(slot)}
                  aria-label="Delete this planned TikTok"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-edge text-ink-muted hover:text-alert hover:border-alert/40 transition-colors"
                >
                  <Trash2 size={15} strokeWidth={2} />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export { localInputValue as slotLocalInputValue }
