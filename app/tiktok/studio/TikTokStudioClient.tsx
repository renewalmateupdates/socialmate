'use client'
import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import Toast from '@/components/Toast'
import BlackFridayBanner from '@/components/BlackFridayBanner'
import { useWorkspace } from '@/contexts/WorkspaceContext'
import FilmstripTimeline, { type TimelineFrame } from '@/components/tiktok/FilmstripTimeline'
import SafeAreaOverlay from '@/components/tiktok/SafeAreaOverlay'
import PhotoComposer from '@/components/tiktok/PhotoComposer'
import {
  AlertTriangle, ArrowRight, CalendarDays, Check, CheckCircle2, HelpCircle, Image as ImageIcon, Loader2,
  Mic, Music, Pause, Play, Rocket, Smartphone, Sparkles, Volume2, VolumeX,
  MessageCircle, Palette, Scissors, Type, XCircle, Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { track, type TrackParams } from '@/lib/analytics'
import { tiktokChunkRanges } from '@/lib/tiktok-chunks'
import { STUDIO_POLL_MS, tiktokReasonInWords } from '@/lib/tiktok-publish-status'
import { confirmTiktokUpload, putStagedVideo, uploadToTiktok } from '@/lib/tiktok-upload'
import {
  cannotPostDirect, defaultCoverTime, fullTikTokCaption, postBlocker, tagsToAppend, type PostBlocker,
} from '@/lib/tiktok-studio'
import { TIKTOK_PACK, TIKTOK_PACK_PRICE } from '@/lib/tiktok-pack'
import AndroidBetaNote from '@/components/AndroidBetaNote'
import FeedbackLink from '@/components/FeedbackLink'
import YouTubeAlsoCard, { type YouTubeAlsoProps } from '@/components/tiktok/YouTubeAlsoCard'
import { youtubeCrossPostProblem, youtubeFileName, youtubePostBody, youtubeTextFrom, type YouTubeCrossPost } from '@/lib/tiktok-youtube'
import { uploadMediaFile } from '@/lib/media-upload'
import { supabase } from '@/lib/supabase'
import VoicePanel from '@/components/video/VoicePanel'
import ImagesPanel from '@/components/video/ImagesPanel'
import OverlayHandles from '@/components/video/OverlayHandles'
import { useVoicePreview } from '@/components/video/useVoicePreview'
import { drawFraming, drawImages, drawTextBlock, isVertical, type ImageOverlay, type Source } from '@/lib/video/scene'
import { outputSize } from '@/lib/video/render'
import { download, finishVideo } from '@/lib/video/finish'
import type { VoiceClip } from '@/lib/video/voice'
import { clearHandoff, clipsAfter, nextClip, waitingClip, type ClipHandoff } from '@/lib/clips/handoff'
import { COOLING_DAYS } from '@/lib/cooling-days'
import { SlotList, SlotPlanner, formatSlotTime, slotLocalInputValue, slotTimeNextWeek, type TiktokSlot } from './TikTokSlots'

// ── Constants ─────────────────────────────────────────────────────────────────

const MAX_FILE_BYTES   = 500 * 1024 * 1024  // 500 MB
const MAX_DURATION_S   = 600                 // 10 minutes
const MIN_DURATION_S   = 3
const ACCEPTED_FORMATS = ['video/mp4', 'video/quicktime']
const CANVAS_W         = 720
const CANVAS_H         = 1280

const FILTERS: Record<string, string> = {
  'None':          '',
  'Amber':         'sepia(0.4) saturate(1.3) brightness(1.05)',
  'Light Blue':    'hue-rotate(190deg) saturate(0.9) brightness(1.1)',
  'B&W':           'grayscale(1)',
  'Dark Contrast': 'contrast(1.4) brightness(0.9)',
  'Warm':          'sepia(0.2) saturate(1.4) hue-rotate(-10deg)',
  'Cool':          'hue-rotate(20deg) saturate(0.85) brightness(1.05)',
  'Cinematic':     'contrast(1.15) saturate(0.85) brightness(0.95) sepia(0.1)',
}

const CAPTION_COLORS   = ['#ffffff', '#000000', '#facc15', '#ef4444', '#22d3ee']
// Labels only. Which of these a creator may actually use comes from TikTok's
// creator_info response, never from this list — the audit checks that the app
// offers exactly what the account allows and nothing more.
const PRIVACY_LABELS: Record<string, string> = {
  PUBLIC_TO_EVERYONE:    'Everyone',
  MUTUAL_FOLLOW_FRIENDS: 'Friends',
  FOLLOWER_OF_CREATOR:   'Followers',
  SELF_ONLY:             'Only me',
}
// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * A Date as "YYYY-MM-DDTHH:mm" in the browser's local time, for a
 * `<input type="datetime-local">`'s `min` (and for building its initial
 * value). `toISOString().slice(0, 16)` looks the same shape but is UTC, which
 * silently moves the bound by the viewer's offset from UTC.
 */
function localDatetimeInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function formatTime(s: number) {
  const m   = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function formatBytes(b: number) {
  return b < 1024 * 1024
    ? `${(b / 1024).toFixed(0)} KB`
    : `${(b / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * A response body as JSON, or a readable error when it isn't JSON.
 *
 * A server error page (a timeout, a crash) is not JSON, and `res.json()` threw
 * on it: Safari's message is "The string did not match the expected pattern."
 * That was the whole error a creator saw, and the funnel recorded no code.
 */
async function readJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text().catch(() => '')
  try {
    const parsed = text ? JSON.parse(text) : {}
    return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {}
  } catch {
    return {
      error: `SocialMate's server answered ${res.status} with no details. Try again in a minute.`,
      code:  `http_${res.status}`,
    }
  }
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CreatorLimits {
  privacyOptions: string[]
  commentDisabled: boolean
  duetDisabled: boolean
  stitchDisabled: boolean
  maxDurationSec: number
  infoOk: boolean
  /** TikTok's reason for refusing posts right now, when it gave one. */
  infoErrorCode: string | null
  /** Still waiting on TikTok's answer, so nothing above is known yet. */
  infoLoading: boolean
}

type TikTokAccountChoice = { id: string; name: string | null; avatar_url: string | null; open_id: string; connected_at: string }

/** Two accounts can share a nickname, so those also say when they were connected. */
function accountLabel(a: TikTokAccountChoice, all: TikTokAccountChoice[]): string {
  const name = a.name || 'TikTok account'
  if (all.filter(o => (o.name || 'TikTok account') === name).length < 2) return name
  return `${name} (connected ${new Date(a.connected_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })})`
}

type CreatorInfo = {
  /** The connection itself, for disconnecting exactly this one. */
  account_id?:  string
  connected:    boolean
  account_name?: string
  avatar_url?:  string
  open_id?:     string
  username?:    string | null
  /** Every TikTok this workspace can post from, first connected first. */
  accounts?:    TikTokAccountChoice[]
  creator_info?: Record<string, unknown>
  info_ok?:     boolean
  info_error_code?: string | null
}

// TikTok's required text for a disclosure that is switched on with nothing chosen.
const DISCLOSURE_REQUIRED = 'You need to indicate if your content promotes yourself, a third party, or both.'

// creator_info errors that mean "this account cannot post right now", which the
// guidelines say to answer with "try again later", not with "reconnect".
const CANT_POST_NOW = new Set(['spam_risk_too_many_posts', 'spam_risk_user_banned_from_posting', 'reached_active_user_cap'])

/**
 * Asks the device to keep its screen on while an upload runs, and returns the
 * release. A phone that locks mid-upload suspends the page and the upload is
 * cut off ("Load failed"). Screen Wake Lock is in Safari 16.4+ and Chrome;
 * where it is missing or refused, nothing changes.
 */
async function keepScreenOn(): Promise<() => void> {
  type Sentinel = { release(): Promise<void> }
  const wakeLock = (navigator as unknown as { wakeLock?: { request(type: 'screen'): Promise<Sentinel> } }).wakeLock
  if (!wakeLock) return () => {}
  try {
    const sentinel = await wakeLock.request('screen')
    return () => { void sentinel.release().catch(() => {}) }
  } catch {
    return () => {}
  }
}

// ── Post settings panel (shared between right panel and mobile Post tab) ──────

/** Where the creator stands for scheduling (GET /api/tiktok/pack). */
type ScheduleRoom = { monthly: number; used: number; packVideos: number }
type PostRemedy   = 'drafts_or_private' | 'tiktok_pack'

interface PostSettingsPanelProps {
  postCaption:     string
  setPostCaption:  (v: string) => void
  charCount:       number
  hashtags:        string[]
  setHashtags:     (fn: (prev: string[]) => string[]) => void
  hashtagInput:    string
  setHashtagInput: (v: string) => void
  aiHashtagLoading: boolean
  suggestHashtags: () => void
  privacyLevel:    string
  setPrivacyLevel: (v: string) => void
  limits:          CreatorLimits
  commercial:      boolean
  setCommercial:   (v: boolean) => void
  yourBrand:       boolean
  setYourBrand:    (v: boolean) => void
  brandedContent:  boolean
  setBrandedContent: (v: boolean) => void
  disableDuet:     boolean
  setDisableDuet:  (v: boolean) => void
  disableStitch:   boolean
  setDisableStitch: (v: boolean) => void
  disableComment:  boolean
  setDisableComment: (v: boolean) => void
  scheduleMode:    'now' | 'schedule' | 'drafts'
  setScheduleMode: (v: 'now' | 'schedule' | 'drafts') => void
  scheduledAt:     string
  setScheduledAt:  (v: string) => void
  postError:       string | null
  /** The creator's TikTok nickname, shown so they know which account gets the post. */
  accountName:     string | null
  /** The workspace's TikToks, the one in use, and a change of it. Shown when there are several. */
  accounts:        TikTokAccountChoice[]
  accountId:       string | null
  chooseAccount:   (id: string) => void
  /** drafts_or_private: TikTok refused a direct post that could still go to drafts.
   *  tiktok_pack: the month's TikTok videos are used and a pack would schedule it. */
  postRemedy:      PostRemedy | null
  sendToDraftsInstead: () => void
  /** Opens the TikTok pack's checkout in a new tab (lib/tiktok-pack.ts). */
  buyTiktokPack:   () => void
  packBusy:        boolean
  /** waiting: checkout is open in another tab. paid: this tab is back from paying. */
  packNotice:      'waiting' | 'paid' | null
  /** The month's TikTok videos and the pack, for the line under the date. */
  scheduleRoom:    ScheduleRoom | null
  videoUrl:        string | null
  isWorking:       boolean
  uploading:       boolean
  /** Share of the finished video made so far, 0 to 100; null when it isn't being made. */
  making:          number | null
  posting:         boolean
  /** Share of a multi-piece upload TikTok has, 0 to 100; null when not measured. */
  uploadPercent:   number | null
  handlePost:      () => void
  /** "Also post to YouTube Shorts" (lib/tiktok-youtube.ts). */
  youtube:         YouTubeAlsoProps
}

// What the creator is told, and taken to, when a press finds something missing.
const BLOCKER_TEXT: Record<PostBlocker, string> = {
  disclosure:      DISCLOSURE_REQUIRED,
  branded_private: 'Branded content visibility cannot be set to private.',
  privacy:         'Choose who can see this video first.',
  schedule:        'Pick a date and time to post it.',
}

function PostSettingsPanel({
  postCaption, setPostCaption, charCount,
  hashtags, setHashtags, hashtagInput, setHashtagInput,
  aiHashtagLoading, suggestHashtags,
  privacyLevel, setPrivacyLevel,
  limits, commercial, setCommercial, yourBrand, setYourBrand, brandedContent, setBrandedContent,
  disableDuet, setDisableDuet,
  disableStitch, setDisableStitch,
  disableComment, setDisableComment,
  scheduleMode, setScheduleMode,
  scheduledAt, setScheduledAt,
  postError, accountName, accounts, accountId, chooseAccount, postRemedy, sendToDraftsInstead, videoUrl, isWorking, uploading, making, posting,
  uploadPercent, handlePost, buyTiktokPack, packBusy, packNotice, scheduleRoom, youtube,
}: PostSettingsPanelProps) {
  const roomLeft = scheduleRoom ? Math.max(0, scheduleRoom.monthly - scheduleRoom.used) : 0
  // Computed once, not on every render — it only needs to be "about now",
  // never a precise clock, and calling Date.now() during render is impure.
  const scheduleMin = useMemo(() => localDatetimeInputValue(new Date(Date.now() + 5 * 60_000)), [])

  // What still has to be chosen (lib/tiktok-studio.ts). The button used to sit
  // greyed out with the reason in a hover tooltip, which a phone never shows.
  // Now the reason is on screen and a press takes the creator to the choice.
  const blocker = postBlocker({
    mode: scheduleMode, privacyLevel, privacyOptionCount: limits.privacyOptions.length,
    commercial, yourBrand, brandedContent, scheduledAt,
  })
  const cannotPost = cannotPostDirect(scheduleMode, limits.privacyOptions.length)

  // Per panel instance: the phone layout and the desktop panel each have their own.
  const privacyRef    = useRef<HTMLSelectElement>(null)
  const disclosureRef = useRef<HTMLDivElement>(null)
  const scheduleRef   = useRef<HTMLInputElement>(null)
  const [nudged, setNudged] = useState<PostBlocker | null>(null)
  // Lit only while that choice is still the one missing.
  const nudge = nudged !== null && nudged === blocker ? nudged : null

  const showBlocker = (b: PostBlocker) => {
    const el = b === 'disclosure' ? disclosureRef.current : b === 'schedule' ? scheduleRef.current : privacyRef.current
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (el instanceof HTMLSelectElement || el instanceof HTMLInputElement) el.focus({ preventScroll: true })
    setNudged(b)
    track('tiktok_post_blocked', { reason: b, mode: scheduleMode })
  }
  const ring = (b: PostBlocker | PostBlocker[]) =>
    nudge && (Array.isArray(b) ? b.includes(nudge) : b === nudge) ? ' ring-2 ring-[#fe2c55] ring-offset-2 ring-offset-void' : ''

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 space-y-5 overflow-y-auto">

        {/* Which TikTok this goes to, when the workspace has more than one.
            First, because the audiences below are that account's own. */}
        {accounts.length > 1 && (
          <label className="block text-xs font-bold text-ink-muted uppercase tracking-wider">
            TikTok account
            <select
              value={accountId ?? ''}
              onChange={e => chooseAccount(e.target.value)}
              disabled={isWorking}
              className="mt-2 w-full min-h-[44px] rounded-xl border border-edge bg-panel px-3 text-sm font-normal normal-case tracking-normal text-ink-high focus:border-[#fe2c55] focus:outline-none disabled:opacity-50"
            >
              {accounts.map(a => <option key={a.id} value={a.id}>{accountLabel(a, accounts)}</option>)}
            </select>
          </label>
        )}

        {/* Caption */}
        <div>
          <label className="text-xs font-bold text-ink-muted uppercase tracking-wider block mb-2">
            Post Caption
          </label>
          <p className="text-xs text-ink-faint mb-2">
            This is the description shown on your TikTok post — separate from any video overlay text.
          </p>
          <textarea
            value={postCaption}
            onChange={e => setPostCaption(e.target.value.slice(0, 2200))}
            placeholder="Describe your video…"
            rows={5}
            className="w-full bg-panel border border-edge rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-ink-faint resize-none focus:border-[#fe2c55] outline-none transition-colors"
          />
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs text-ink-faint">{charCount} / 2200</p>
            {charCount > 1800 && (
              <p className="text-xs text-amber-500">{2200 - charCount} chars left</p>
            )}
          </div>
        </div>

        {/* Hashtags */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold text-ink-muted uppercase tracking-wider">Hashtags</label>
            <button
              onClick={suggestHashtags}
              disabled={!postCaption || aiHashtagLoading}
              className="text-xs text-[#fe2c55] disabled:opacity-40 hover:underline font-semibold transition-opacity"
            >
              {aiHashtagLoading ? '…thinking' : <span className="inline-flex items-center gap-1"><Sparkles size={12} strokeWidth={2} /> AI Suggest (5 cr)</span>}
            </button>
          </div>
          <div className="flex gap-2 mb-2">
            <input
              value={hashtagInput}
              onChange={e => setHashtagInput(e.target.value.replace(/^#/, ''))}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  const tag = hashtagInput.trim()
                  if (tag && !hashtags.includes(tag) && hashtags.length < 30) {
                    setHashtags(prev => [...prev, tag])
                    setHashtagInput('')
                  }
                }
              }}
              placeholder="#fyp · press Enter to add"
              className="flex-1 bg-panel border border-edge rounded-xl px-3 py-2 text-xs text-white placeholder:text-ink-faint focus:border-[#fe2c55] outline-none transition-colors"
            />
          </div>
          <p className="text-xs text-ink-faint mb-2">
            Added to the end of your caption when you post. Tags already in the caption are skipped.
          </p>
          {hashtags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {hashtags.map(tag => (
                <span
                  key={tag}
                  className="flex items-center gap-1 px-2 py-1 bg-raised border border-edge rounded-xl text-xs text-ink-high"
                >
                  #{tag}
                  <button
                    onClick={() => setHashtags(prev => prev.filter(t => t !== tag))}
                    className="text-ink-muted hover:text-red-400 leading-none transition-colors"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Privacy - from TikTok, never pre-selected.

            The audit requires the creator to actively choose who can see the
            post. This used to default to PUBLIC_TO_EVERYONE, which both fails
            that check and quietly decides something the creator did not. */}
        <div>
          <label className="text-xs font-bold text-ink-muted uppercase tracking-wider block mb-2">
            Who can see this <span className="text-[#fe2c55]">*</span>
          </label>
          {limits.privacyOptions.length === 0 ? (
            <p className="text-xs text-amber">
              {limits.infoLoading
                ? 'Checking your TikTok account…'
                : limits.infoErrorCode && CANT_POST_NOW.has(limits.infoErrorCode)
                ? 'TikTok is not accepting new posts from this account right now. Try again later.'
                : limits.infoOk
                ? 'TikTok reports no available privacy settings for this account.'
                : 'Could not reach TikTok for this account settings. Reconnect TikTok and try again.'}
            </p>
          ) : (
            // A dropdown with no default, as TikTok's guidelines specify. The
            // options are exactly what this account allows, from creator_info.
            <select
              ref={privacyRef}
              value={privacyLevel}
              onChange={e => setPrivacyLevel(e.target.value)}
              aria-label="Who can see this video"
              className={`w-full min-h-[44px] rounded-xl border border-edge bg-panel px-3 text-sm text-ink-high focus:border-[#fe2c55] focus:outline-none${ring(['privacy', 'branded_private'])}`}
            >
              <option value="" disabled>Choose who can see this video</option>
              {limits.privacyOptions.map(opt => {
                // Branded content can never be private, so "Only me" is
                // unavailable while it is selected.
                const lockedByBranding = brandedContent && opt === 'SELF_ONLY'
                return (
                  <option key={opt} value={opt} disabled={lockedByBranding}>
                    {PRIVACY_LABELS[opt] ?? opt}{lockedByBranding ? ' (not available for branded content)' : ''}
                  </option>
                )
              })}
            </select>
          )}
          {!privacyLevel && limits.privacyOptions.length > 0 && (
            <p className={`mt-2 text-[11px] ${nudge === 'privacy' ? 'text-[#fe2c55] font-semibold' : 'text-ink-faint'}`}>
              {scheduleMode === 'drafts'
                ? 'Not needed for drafts: you choose who can see it in the TikTok app.'
                : 'Choose one to post. TikTok asks every time, so there is no default.'}
            </p>
          )}
          {brandedContent && (
            <p className={`mt-2 text-[11px] ${privacyLevel === 'SELF_ONLY' ? 'text-alert' : 'text-ink-muted'}`}>
              Branded content visibility cannot be set to private.
            </p>
          )}
        </div>

        {/* Interactions - disabled where the account disables them.

            These were free toggles. A creator whose account has comments off
            saw a comment switch that did nothing, and the audit checks exactly
            this. */}
        {/* "Allow" switches, all off until the creator turns them on, in
            TikTok's own wording and order. They used to read "Disable X" and
            start switched on: the same setting, but on screen the opposite of
            what the guidelines describe. */}
        <div>
          <label className="text-xs font-bold text-ink-muted uppercase tracking-wider block mb-2">Interactions</label>
          <div className="space-y-2">
            {[
              { key: 'comment', label: 'Allow Comment', disabled: disableComment, setDisabled: setDisableComment, off: limits.commentDisabled },
              { key: 'duet',    label: 'Allow Duet',    disabled: disableDuet,    setDisabled: setDisableDuet,    off: limits.duetDisabled },
              { key: 'stitch',  label: 'Allow Stitch',  disabled: disableStitch,  setDisabled: setDisableStitch,  off: limits.stitchDisabled },
            ].map(({ key, label, disabled, setDisabled, off }) => {
              const allowed = !off && !disabled
              return (
                <div key={key} className="flex items-center justify-between">
                  <span className={`text-xs ${off ? 'text-ink-faint' : 'text-ink-muted'}`}>
                    {label}
                    {off && <span className="ml-1.5 text-[10px] text-ink-faint">turned off in your TikTok settings</span>}
                  </span>
                  <button
                    onClick={() => !off && setDisabled(!disabled)}
                    disabled={off}
                    role="switch"
                    aria-checked={allowed}
                    aria-label={label}
                    className={`w-9 h-5 rounded-full transition-colors relative shrink-0 ${
                      off ? 'bg-raised opacity-40 cursor-not-allowed' : allowed ? 'bg-[#fe2c55]' : 'bg-raised'
                    }`}
                  >
                    {/* left-0.5 is load-bearing. Without it the knob, an inline
                        span, takes the button's centered static position: an off
                        switch drew its knob flush right and read as on, which is
                        the one thing TikTok's guidelines say these must not do. */}
                    <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      allowed ? 'translate-x-4' : 'translate-x-0'
                    }`} />
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        {/* Commercial content disclosure.

            Required by TikTok content sharing guidelines and absent entirely
            before. The declaration text below is not decoration - it is the
            disclosure TikTok requires be shown to the creator before posting,
            and it changes with what they select. */}
        <div ref={disclosureRef} className={`rounded-xl${ring('disclosure')}`}>
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-ink-muted uppercase tracking-wider">Content disclosure</label>
            <button
              onClick={() => {
                const next = !commercial
                setCommercial(next)
                if (!next) { setYourBrand(false); setBrandedContent(false) }
              }}
              role="switch"
              aria-checked={commercial}
              aria-label="Disclose commercial content"
              className={`w-9 h-5 rounded-full transition-colors relative shrink-0 ${commercial ? 'bg-[#fe2c55]' : 'bg-raised'}`}
            >
              <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${commercial ? 'translate-x-4' : 'translate-x-0'}`} />
            </button>
          </div>
          <p className="mt-1 text-[11px] text-ink-faint">
            Turn this on if this video promotes yourself, a brand, or a product or service.
          </p>

          {commercial && (
            <div className="mt-3 space-y-2">
              {[
                { on: yourBrand,      set: setYourBrand,      label: 'Your brand',
                  sub: 'You are promoting yourself or your own business.' },
                { on: brandedContent, set: setBrandedContent, label: 'Branded content',
                  sub: 'You are posting on behalf of a brand, as a paid partnership.' },
              ].map(o => (
                <button
                  key={o.label}
                  onClick={() => o.set(!o.on)}
                  className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors ${
                    o.on ? 'border-[#fe2c55]/50 bg-[#fe2c55]/10' : 'border-edge bg-panel'
                  }`}
                >
                  <span className="text-xs font-bold text-ink-high">{o.label}</span>
                  <span className="block text-[11px] text-ink-muted mt-0.5">{o.sub}</span>
                </button>
              ))}

              {!yourBrand && !brandedContent && (
                <p className="text-[11px] text-alert">{DISCLOSURE_REQUIRED}</p>
              )}

              {/* TikTok's wording, word for word. */}
              {(yourBrand || brandedContent) && (
                <p className="text-[11px] leading-relaxed text-ink-muted">
                  {brandedContent
                    ? "Your video will be labeled as 'Paid partnership'"
                    : "Your video will be labeled as 'Promotional content'"}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Schedule */}
        <div>
          <label className="text-xs font-bold text-ink-muted uppercase tracking-wider block mb-2">When to Post</label>
          <div className="flex gap-2 mb-2">
            {(['now', 'schedule'] as const).map(m => (
              <button
                key={m}
                onClick={() => setScheduleMode(m)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all ${
                  scheduleMode === m
                    ? 'bg-[#fe2c55] border-[#fe2c55] text-white shadow-sm shadow-[#fe2c55]/30'
                    : 'bg-panel border-edge text-ink-muted hover:border-edge-lit hover:text-ink-high'
                }`}
              >
                {m === 'now' ? <span className="inline-flex items-center gap-1.5 justify-center"><Zap size={13} strokeWidth={2} /> Post Now</span> : <span className="inline-flex items-center gap-1.5 justify-center"><CalendarDays size={13} strokeWidth={2} /> Schedule</span>}
              </button>
            ))}
          </div>

          {/* The only route to TikTok's sound library. TikTok never exposes
              sound audio to a third party, so a track can only be added inside
              their app — which means getting the video there as a draft. */}
          <button
            onClick={() => setScheduleMode('drafts')}
            className={`w-full py-2.5 px-3 rounded-xl text-left border transition-all mb-2 ${
              scheduleMode === 'drafts'
                ? 'bg-[#fe2c55]/10 border-[#fe2c55]/50'
                : 'bg-panel border-edge hover:border-edge-lit'
            }`}
          >
            <span className={`text-xs font-bold inline-flex items-center gap-1.5 ${scheduleMode === 'drafts' ? 'text-[#fe2c55]' : 'text-ink-high'}`}>
              <Music size={13} strokeWidth={2} /> Send to TikTok drafts
            </span>
            {/* This used to end "On desktop, use Post Now instead", which sent
                creators with public accounts to the one option TikTok refuses
                until our content sharing audit passes. */}
            <span className="block text-[11px] text-ink-muted mt-0.5 leading-snug">
              Finish it in the TikTok phone app, where you can add any sound from
              TikTok&apos;s library.
            </span>
          </button>
          {scheduleMode === 'schedule' && (
            <>
              <input
                ref={scheduleRef}
                type="datetime-local"
                value={scheduledAt}
                onChange={e => setScheduledAt(e.target.value)}
                min={scheduleMin}
                aria-label="Date and time to post"
                className={`w-full bg-panel border border-edge rounded-xl px-3 py-2 text-sm text-white focus:border-[#fe2c55] outline-none transition-colors${ring('schedule')}`}
              />
              {/* The count was invisible until a schedule was refused, after
                  the video had already uploaded. */}
              {scheduleRoom && (
                <p className="text-[11px] text-ink-muted mt-1.5 leading-snug">
                  {roomLeft > 0
                    ? `You can schedule ${roomLeft} more this month.`
                    : `This month's ${scheduleRoom.monthly} TikTok videos are used.`}
                  {scheduleRoom.packVideos > 0 && ` Your TikTok pack has ${scheduleRoom.packVideos} left.`}
                  {roomLeft === 0 && scheduleRoom.packVideos === 0 && (
                    <>
                      {' '}
                      <button
                        type="button"
                        onClick={buyTiktokPack}
                        disabled={packBusy}
                        className="underline font-semibold text-ink-high hover:text-white disabled:opacity-50"
                      >
                        Add {TIKTOK_PACK.videos} for {TIKTOK_PACK_PRICE}
                      </button>
                    </>
                  )}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* CTA */}
      <div className="pt-4 mt-4 border-t border-edge space-y-2">
        <YouTubeAlsoCard {...youtube} />
        {packNotice && (
          <div className="flex items-start gap-2 p-3 bg-emerald-950/40 border border-emerald-800/50 rounded-xl">
            <CheckCircle2 className="text-emerald-400 mt-0.5 shrink-0" size={13} strokeWidth={2} />
            <p className="text-xs text-emerald-300">
              {packNotice === 'waiting'
                ? `Checkout is open in a new tab. Once you've paid, press Schedule again here: your video is still here.`
                : `Your TikTok pack is paid. Its ${TIKTOK_PACK.videos} scheduled videos are on your account in a moment, and they never expire. If your video is open in another tab, schedule it there.`}
            </p>
          </div>
        )}
        {postError && (
          <div className="flex items-start gap-2 p-3 bg-red-950/40 border border-red-800/50 rounded-xl">
            <AlertTriangle className="text-red-400 mt-0.5 shrink-0" size={13} strokeWidth={2} />
            <div className="space-y-2 min-w-0">
              <p className="text-xs text-red-400">{postError}</p>
              {/* The error already named drafts as the way through. Make it one
                  tap instead of switching modes and starting over by hand. */}
              {postRemedy === 'drafts_or_private' && scheduleMode !== 'drafts' && (
                <button
                  onClick={sendToDraftsInstead}
                  disabled={isWorking}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#fe2c55] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-40 transition-opacity"
                >
                  <Music size={13} strokeWidth={2} /> Send to TikTok drafts instead
                </button>
              )}
              {postRemedy === 'tiktok_pack' && (
                <button
                  onClick={buyTiktokPack}
                  disabled={packBusy || isWorking}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#fe2c55] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-40 transition-opacity"
                >
                  {packBusy
                    ? <Loader2 size={13} strokeWidth={2} className="animate-spin" />
                    : <Zap size={13} strokeWidth={2} />}
                  Add {TIKTOK_PACK.videos} scheduled videos for {TIKTOK_PACK_PRICE}
                </button>
              )}
            </div>
          </div>
        )}
        {/* TikTok requires a consent declaration before the publish button on
            every direct post, not only when commercial content is disclosed --
            it was previously nested inside the disclosure section and only
            rendered when that was on, so the default (non-commercial) post
            showed no declaration at all. Drafts don't use post_info at all
            (TikTok's own inbox endpoint ignores it), so this doesn't apply. */}
        {scheduleMode !== 'drafts' && (
          <p className="text-[11px] leading-relaxed text-ink-muted text-center">
            By posting, you agree to TikTok&apos;s{' '}
            {brandedContent && (
              <>
                <a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noopener noreferrer"
                   className="text-[#fe2c55] underline underline-offset-2">Branded Content Policy</a>
                {' '}and{' '}
              </>
            )}
            <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noopener noreferrer"
               className="text-[#fe2c55] underline underline-offset-2">Music Usage Confirmation</a>.
          </p>
        )}
        {/* Which account gets the post. The guidelines require the creator's
            nickname on the posting page; the header shows it too. */}
        {accountName && (
          <p className="text-xs text-ink-muted text-center">
            {scheduleMode === 'drafts' ? 'Sending to the drafts of ' : 'Posting to '}
            <span className="font-semibold text-ink-high">{accountName}</span> on TikTok
          </p>
        )}
        {/* What is missing, on screen rather than in a hover tooltip, and one
            tap from being fixed. */}
        {blocker && !isWorking && (
          <button
            type="button"
            onClick={() => showBlocker(blocker)}
            className="w-full min-h-[44px] text-left flex items-start gap-2 rounded-xl border border-amber/40 bg-amber/10 px-3 py-2.5 text-xs text-amber"
          >
            <AlertTriangle size={13} strokeWidth={2} className="mt-0.5 shrink-0" />
            <span>{BLOCKER_TEXT[blocker]} <span className="font-bold underline underline-offset-2">Show me</span></span>
          </button>
        )}
        {cannotPost && !blocker && !isWorking && (
          <p className="text-xs text-amber text-center">
            TikTok is not offering any audience for this account right now, so it cannot post directly. Send it to your TikTok drafts instead, or reconnect TikTok.
          </p>
        )}
        <button
          // A press with something missing goes to it instead of doing nothing.
          onClick={() => (blocker ? showBlocker(blocker) : handlePost())}
          disabled={!videoUrl || isWorking || (cannotPost && !blocker)}
          className="w-full min-h-[48px] bg-[#fe2c55] text-white font-extrabold py-3.5 rounded-2xl hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#fe2c55]/20"
        >
          {making !== null
            ? <><Loader2 size={15} strokeWidth={2} className="animate-spin" /> Making your video… {making}%</>
            : uploading
            ? <><Loader2 size={15} strokeWidth={2} className="animate-spin" /> {scheduleMode === 'schedule' ? 'Saving video…' : `Uploading to TikTok…${uploadPercent !== null ? ` ${uploadPercent}%` : ''}`}</>
            : posting
            ? <><Rocket size={15} strokeWidth={2} className="animate-pulse" /> {scheduleMode === 'schedule' ? 'Scheduling…' : 'Publishing…'}</>
            : scheduleMode === 'schedule'
            ? <><CalendarDays size={15} strokeWidth={2} /> Schedule Video</>
            : scheduleMode === 'drafts'
            ? <><Music size={15} strokeWidth={2} /> Send to TikTok drafts</>
            : <><Rocket size={15} strokeWidth={2} /> Post to TikTok</>}
        </button>
        <p className="text-xs text-ink-faint text-center">
          {uploading
            ? (scheduleMode === 'schedule'
                ? 'Saving your video so it can be posted later. Keep this screen open until it finishes.'
                : 'Uploading your video directly to TikTok. Keep this screen open until it finishes.')
            : scheduleMode === 'schedule'
            ? "Saved now and posted to TikTok at the time you pick, with the privacy you chose."
            : scheduleMode === 'drafts'
            ? 'It can take a few minutes to arrive in your TikTok inbox. Tap the notification there to finish and post it.'
            : 'After you post, TikTok can take a few minutes to process your video before it appears on your profile.'}
        </p>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

const noVideoCard = 'flex min-h-[44px] flex-col items-start gap-1 rounded-2xl border border-edge bg-panel p-3.5 text-left text-sm transition-colors hover:border-edge-lit'

export default function TikTokStudioClient({ initialConnected }: {
  /**
   * Whether our own database has a TikTok connection for this person, read by
   * the server page. Lets the first HTML be the studio itself (or the connect
   * screen) instead of a full-screen spinner held until TikTok answers
   * creator_info, which on a phone took seconds (Nov 20, 2026: this page
   * scored 49 on phones, the busiest app page there).
   */
  initialConnected?: boolean
} = {}) {
  // Connection state
  const [creator, setCreator]         = useState<CreatorInfo | null>(null)
  const [creatorLoading, setCreatorLoading] = useState(true)

  // What this account actually permits, straight from TikTok. Falls back to the
  // most restrictive reading rather than an optimistic one, so a failed lookup
  // never quietly offers an option the account does not have.
  const ci = (creator?.creator_info ?? {}) as Record<string, unknown>
  const limits: CreatorLimits = {
    privacyOptions:  Array.isArray(ci.privacy_level_options) ? ci.privacy_level_options as string[] : [],
    commentDisabled: ci.comment_disabled !== false,
    duetDisabled:    ci.duet_disabled    !== false,
    stitchDisabled:  ci.stitch_disabled  !== false,
    maxDurationSec:  typeof ci.max_video_post_duration_sec === 'number' ? ci.max_video_post_duration_sec : MAX_DURATION_S,
    infoOk:          creator?.info_ok === true,
    infoErrorCode:   creator?.info_error_code ?? null,
    infoLoading:     creatorLoading,
  }

  // Arriving straight from connecting TikTok: /accounts records the connect and
  // forwards here with ?connected=1. Read once, then dropped from the address so
  // a reload is an ordinary visit.
  const searchParams = useSearchParams()
  // For the Black Friday line after a post: TikTok creators are most of the
  // people who publish and rarely open the Dashboard, where the deal showed.
  const { plan, activeWorkspace } = useWorkspace()
  // Which workspace's Video Studio posts from: a client workspace's own
  // account, or the personal one (workspace_id null on connected_accounts).
  const accountWs = !activeWorkspace || activeWorkspace.is_personal ? null : activeWorkspace.id
  // The TikTok picked in the post form, when this workspace has several. It
  // belongs to the workspace it was picked in, so switching goes back to the first.
  const [picked, setPicked] = useState<{ ws: string | null; id: string } | null>(null)
  const pickedId = picked && picked.ws === accountWs ? picked.id : ''
  const viaConnect = useRef(searchParams.get('connected') === '1')
  // From the Dashboard's "post your first video" card (Nov 13, 2026).
  const viaDashboard = useRef(searchParams.get('from') === 'dashboard')
  // From onboarding, for someone who connected only TikTok (Nov 20, 2026). Since
  // Dec 22 setup hands over here by itself and adds ?connected=1 for the note.
  const viaOnboarding = useRef(searchParams.get('from') === 'onboarding')
  // From the clip maker, with a finished clip waiting in this browser.
  const viaClip = useRef(searchParams.get('from') === 'clip')
  const [connectedToast, setConnectedToast] = useState('')
  useEffect(() => {
    if (viaDashboard.current || viaOnboarding.current || viaClip.current) {
      const cleaned = new URL(window.location.href)
      cleaned.searchParams.delete('from')
      window.history.replaceState(null, '', cleaned.pathname + cleaned.search)
    }
    if (!viaConnect.current) return
    setConnectedToast('TikTok connected. Add a video to post it.')
    const cleaned = new URL(window.location.href)
    cleaned.searchParams.delete('connected')
    window.history.replaceState(null, '', cleaned.pathname + cleaned.search)
    const timer = setTimeout(() => setConnectedToast(''), 4000)
    return () => clearTimeout(timer)
  }, [])

  // Once per visit, after the connection check settles: did TikTok users ever
  // get here at all? Until this, nothing could say. `via: 'connect'` marks the
  // visits that came straight from connecting.
  const openedTracked = useRef(false)
  useEffect(() => {
    if (creatorLoading || openedTracked.current) return
    openedTracked.current = true
    track('tiktok_studio_opened', {
      connected: !!creator?.connected,
      ...(viaOnboarding.current ? { via: 'onboarding' } : viaConnect.current ? { via: 'connect' } : viaDashboard.current ? { via: 'dashboard' } : viaClip.current ? { via: 'clip' } : {}),
    })
  }, [creatorLoading, creator?.connected])

  // File state
  const [videoFile, setVideoFile]     = useState<File | null>(null)
  const [videoUrl, setVideoUrl]       = useState<string | null>(null)
  const [dragOver, setDragOver]       = useState(false)
  const [fileError, setFileError]     = useState<string | null>(null)

  // Playback state
  const [videoDuration, setVideoDuration] = useState(0)
  const [currentTime, setCurrentTime]     = useState(0)
  const [isPlaying, setIsPlaying]         = useState(false)
  const [trimStart, setTrimStart]         = useState(0)
  const [trimEnd, setTrimEnd]             = useState(0)
  const [volume, setVolume]               = useState(100)
  // Frames come back from the timeline once, and the cover picker reuses them
  // rather than decoding the video a second time.
  const [frames, setFrames]               = useState<TimelineFrame[]>([])
  const [coverTime, setCoverTime]         = useState<number | null>(null)
  // True while the cover is one Studio picked because the first frame is black.
  const [coverAuto, setCoverAuto]         = useState(false)

  // TikTok uses a video's very first frame as its thumbnail unless told
  // otherwise, and for anything that fades in that frame is black (the Nov 11
  // promo was). When it is, start the cover on the first lit frame instead.
  // Only setters are used, so the timeline can hold on to this callback.
  const handleFramesReady = useCallback((out: TimelineFrame[], meta: { firstFrameDark: boolean }) => {
    setFrames(out)
    if (!meta.firstFrameDark) return
    const t = defaultCoverTime(out)
    if (t === null) return
    // The cover row only appears once frames are ready, and a new video resets
    // the cover, so there is no choice of the creator's to overwrite here.
    setCoverTime(t)
    setCoverAuto(true)
  }, [])
  const [showSafeArea, setShowSafeArea]   = useState(false)
  // "Browse files" assumed the creator already had a finished video, which is
  // the one thing a studio should not assume.
  const [composerOpen, setComposerOpen]   = useState(false)

  // Edit state
  const [activeFilter, setActiveFilter]         = useState('None')
  // Eight presets is a filter menu, not colour control. These compose on top of
  // whichever preset is selected, so a look can be dialled in rather than picked.
  const [adjust, setAdjust] = useState({ brightness: 100, contrast: 100, saturation: 100, warmth: 0 })
  const adjustDefault = adjust.brightness === 100 && adjust.contrast === 100
                     && adjust.saturation === 100 && adjust.warmth === 0
  const [captionOverlay, setCaptionOverlay]     = useState('')
  const [captionPosition, setCaptionPosition]   = useState<'top' | 'center' | 'bottom'>('bottom')
  const [captionColor, setCaptionColor]         = useState('#ffffff')
  const [captionBg, setCaptionBg]               = useState(true)
  const [captionFontSize, setCaptionFontSize]   = useState(32)

  // How a video that isn't already tall sits in the tall frame. 'original' is
  // the video as it is, with black bars, which is how TikTok shows it.
  const [framing, setFraming]       = useState<'original' | 'blur' | 'fill'>('original')
  const [focusX, setFocusX]         = useState(0.5)
  const [wide, setWide]             = useState(false)
  const [images, setImages]         = useState<ImageOverlay[]>([])
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [voices, setVoices]         = useState<VoiceClip[]>([])
  // How loud the video stays while a recording talks.
  const [duck, setDuck]             = useState(0.25)

  // Post settings state
  const [toolTab, setToolTab] = useState<'filters' | 'captions' | 'images' | 'audio' | 'post'>('filters')
  // A field has focus, so the phone keyboard is likely up. The "Next" bar at
  // the bottom hides then, rather than riding the keyboard over the field.
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    const onIn = (e: FocusEvent) => { if (isField(e.target)) setTyping(true) }
    const onOut = () => setTyping(false)
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
    }
  }, [])
  const [postCaption, setPostCaption]           = useState('')
  const [hashtags, setHashtags]                 = useState<string[]>([])
  const [hashtagInput, setHashtagInput]         = useState('')
  // Deliberately empty. TikTok's audit requires the creator to choose an
  // audience rather than inherit one, and a default of PUBLIC_TO_EVERYONE also
  // decided something on their behalf that they may not have wanted.
  const [privacyLevel, setPrivacyLevel]         = useState('')
  const [commercial, setCommercial]             = useState(false)
  const [yourBrand, setYourBrand]               = useState(false)
  const [brandedContent, setBrandedContent]     = useState(false)
  // TikTok's guidelines require these OFF by default -- the creator must
  // manually turn each one on, the same treatment already given to privacy
  // level above. These default to true ("disabled") for exactly that reason.
  const [disableDuet, setDisableDuet]           = useState(true)
  const [disableComment, setDisableComment]     = useState(true)
  const [disableStitch, setDisableStitch]       = useState(true)
  const [scheduleMode, setScheduleMode]         = useState<'now' | 'schedule' | 'drafts'>('now')
  const [scheduledAt, setScheduledAt]           = useState('')
  // "Also post to YouTube Shorts": whether this workspace has YouTube (null
  // until known), the choice, YouTube's own details, and how the send went.
  const [ytConnected, setYtConnected] = useState<boolean | null>(null)
  const [ytOn, setYtOn]               = useState(true)
  const [ytDetails, setYtDetails]     = useState<YouTubeCrossPost>({ privacy: 'public', title: '', madeForKids: null })
  const [ytResult, setYtResult]       = useState<{ state: 'sending' | 'sent' | 'scheduled' | 'client' | 'failed'; message?: string } | null>(null)
  // Asked again when the tab regains focus: "Connect YouTube" opens in a new tab.
  useEffect(() => {
    let live = true
    const check = async () => {
      const { data, error } = await supabase
        .from('connected_accounts')
        .select('platform, workspace_id')
        .eq('platform', 'youtube')
      if (!live) return
      if (error) { console.warn('[tiktok/studio] youtube lookup failed:', error.message); setYtConnected(false); return }
      setYtConnected((data ?? []).some(r => (r.workspace_id ?? null) === (accountWs ?? null)))
    }
    void check()
    const onFocus = () => { void check() }
    window.addEventListener('focus', onFocus)
    return () => { live = false; window.removeEventListener('focus', onFocus) }
  }, [accountWs])
  // TikTok slots (lib/tiktok-slots.ts): planned TikToks waiting for a video,
  // the one this video is filling, and the planner on the empty stage.
  const [slots, setSlots]               = useState<TiktokSlot[]>([])
  // After a Post now: plan the next TikTok while the creator is still here.
  // Most TikTok users post once and never schedule (Dec 14 read of the 15
  // active accounts), so the done screen offers the same time next week.
  const [nextPlanOpen, setNextPlanOpen] = useState(false)
  const [nextPlanned, setNextPlanned]   = useState<TiktokSlot | null>(null)
  const [activeSlot, setActiveSlot]     = useState<TiktokSlot | null>(null)
  const [plannerOpen, setPlannerOpen]   = useState(false)
  const [justSavedSlot, setJustSavedSlot] = useState<string | null>(null)

  // AI hashtags
  const [aiHashtagLoading, setAiHashtagLoading] = useState(false)

  // Export / upload / post state
  // Making the finished video from the edits, before anything uploads. Null
  // when it isn't; else how much of it is done, 0 to 100.
  const [making, setMaking]         = useState<number | null>(null)
  const [saveError, setSaveError]   = useState('')
  const [uploading, setUploading]   = useState(false)
  // How much of a multi-piece upload TikTok has: a long phone upload with no
  // number on it looks stuck, and a creator who leaves the page cuts it off.
  const [uploadPercent, setUploadPercent] = useState<number | null>(null)
  const [posting, setPosting]       = useState(false)
  const [postError, setPostError]   = useState<string | null>(null)
  const [postRemedy, setPostRemedy] = useState<PostRemedy | null>(null)
  // The TikTok pack (lib/tiktok-pack.ts): its checkout opening, the notice
  // around paying, and where the creator stands for scheduling.
  const [packBusy, setPackBusy]         = useState(false)
  const [packNotice, setPackNotice]     = useState<'waiting' | 'paid' | null>(null)
  const [scheduleRoom, setScheduleRoom] = useState<ScheduleRoom | null>(null)
  const [postSuccess, setPostSuccess] = useState(false)
  // TikTok processes asynchronously, so "uploaded" is not "published". Until
  // this settles we are still waiting on their answer, not on ourselves.
  const [publishState, setPublishState] = useState<'idle' | 'checking' | 'live' | 'drafted' | 'rejected' | 'unknown'>('idle')
  const [publishReason, setPublishReason] = useState<string | null>(null)

  // A composed video lives only in this tab. It is a File in memory with an
  // object URL — never uploaded, never written to storage — so a reload or a
  // close destroys it with no way to get it back. Fifteen minutes of building a
  // photo video was lost exactly this way.
  //
  // This catches reload and close. It cannot catch an in-app Link, which is why
  // the Save a copy control below exists as the real answer.
  useEffect(() => {
    if (!videoFile || postSuccess) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [videoFile, postSuccess])

  // Refs
  const videoRef    = useRef<HTMLVideoElement>(null)
  const canvasRef   = useRef<HTMLCanvasElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // When the video picker was opened, to tell "never tried" from "the picker
  // came back empty" (tiktok_picker_opened / _cancelled) and to time the pick.
  const pickerOpenedAt = useRef<number | null>(null)
  const openPicker = () => {
    pickerOpenedAt.current = Date.now()
    track('tiktok_picker_opened', { has_video: !!videoFile })
    fileInputRef.current?.click()
  }
  const pickerCancelled = useCallback(() => {
    const ms = pickerOpenedAt.current !== null ? Date.now() - pickerOpenedAt.current : null
    pickerOpenedAt.current = null
    track('tiktok_picker_cancelled', ms !== null ? { ms } : {})
  }, [])
  // `input.click()` sends a click that bubbles. The empty stage's input sits
  // inside the stage, whose own click opens the picker, so every tap was
  // recorded as two picker opens (Nov 21 to 26: 66 for 33 taps) and asked the
  // browser for a second picker. The inputs stop it here.
  const stopInputClick = useCallback((e: React.MouseEvent<HTMLInputElement>) => e.stopPropagation(), [])
  // The picker closing with nothing chosen fires the input's native `cancel`
  // event, which React has no prop for on <input>, so it is bound here. Both
  // file inputs (empty stage, editor) use this ref; one is mounted at a time.
  const bindFileInput = useCallback((el: HTMLInputElement | null) => {
    fileInputRef.current = el
    el?.addEventListener('cancel', pickerCancelled)
  }, [pickerCancelled])
  const animRef     = useRef<number | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const audioSrcRef = useRef<MediaElementAudioSourceNode | null>(null)

  // Reset audio nodes when video file changes
  useEffect(() => {
    audioSrcRef.current = null
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
  }, [videoFile])

  useEffect(() => {
    return () => {
      audioSrcRef.current = null
      audioCtxRef.current?.close().catch(() => {})
    }
  }, [])

  // ── Load creator info on mount ──────────────────────────────────────────────

  useEffect(() => {
    // Asked again when the workspace switches; an answer for the workspace
    // just left is dropped so it can't overwrite the new one.
    let current = true
    setCreatorLoading(true)
    fetch(`/api/tiktok/creator-info?workspace_id=${accountWs ?? ''}&account_id=${pickedId}`)
      .then(r => r.json())
      .then(d => { if (current) setCreator(d) })
      .catch(() => { if (current) setCreator({ connected: false }) })
      .finally(() => { if (current) setCreatorLoading(false) })
    return () => { current = false }
  }, [accountWs, pickedId])

  // Another of the workspace's TikToks. Its audiences and what it allows can
  // differ, so those choices start over and wait for TikTok's answer about it.
  const showAccount = (next: TikTokAccountChoice, accounts: TikTokAccountChoice[]) => {
    setCreator({ connected: true, accounts, account_id: next.id, account_name: next.name ?? undefined, avatar_url: next.avatar_url ?? undefined, open_id: next.open_id })
    setPrivacyLevel('')
    setDisableDuet(true)
    setDisableComment(true)
    setDisableStitch(true)
    setPicked({ ws: accountWs, id: next.id })
  }
  const chooseAccount = (id: string) => {
    const accounts = creator?.accounts ?? []
    const next = accounts.find(a => a.id === id)
    if (next && id !== creator?.account_id) showAccount(next, accounts)
  }

  // ── Video player sync ───────────────────────────────────────────────────────

  // Plays the recordings with the video and keeps its volume where the export will.
  useVoicePreview(videoRef, voices, duck, volume / 100, videoUrl)

  const handleTimeUpdate = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    setCurrentTime(v.currentTime)
    if (v.currentTime >= trimEnd && trimEnd > 0) {
      v.pause()
      setIsPlaying(false)
    }
  }, [trimEnd])

  const handleVideoLoaded = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    setVideoDuration(v.duration)
    setWide(!isVertical(v.videoWidth, v.videoHeight))
    setTrimEnd(v.duration)
  }, [])

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (isPlaying) {
      v.pause()
      setIsPlaying(false)
    } else {
      if (v.currentTime >= trimEnd) v.currentTime = trimStart
      v.play()
      setIsPlaying(true)
    }
  }, [isPlaying, trimStart, trimEnd])

  const seekTo = useCallback((t: number) => {
    const v = videoRef.current
    if (!v) return
    v.currentTime = t
    setCurrentTime(t)
  }, [])

  // ── Keyboard ────────────────────────────────────────────────────────────────
  // The shortcuts every editor shares. Someone who has used one before will try
  // space and the arrow keys within the first ten seconds, and having them do
  // nothing is what makes a tool feel like a form instead of an instrument.
  useEffect(() => {
    if (!videoUrl) return
    const onKey = (e: KeyboardEvent) => {
      // Never steal a key from someone typing a caption.
      const el = e.target as HTMLElement | null
      const tag = el?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      const v = videoRef.current
      if (!v) return
      const step = e.shiftKey ? 1 : 1 / 30

      switch (e.key) {
        case ' ':
          e.preventDefault(); togglePlay(); break
        case 'ArrowLeft':
          e.preventDefault(); seekTo(Math.max(trimStart, v.currentTime - step)); break
        case 'ArrowRight':
          e.preventDefault(); seekTo(Math.min(trimEnd, v.currentTime + step)); break
        case 'Home':
          e.preventDefault(); seekTo(trimStart); break
        case 'End':
          e.preventDefault(); seekTo(trimEnd); break
        case 'i': case 'I':
          e.preventDefault(); setTrimStart(Math.min(v.currentTime, trimEnd - MIN_DURATION_S)); break
        case 'o': case 'O':
          e.preventDefault(); setTrimEnd(Math.max(v.currentTime, trimStart + MIN_DURATION_S)); break
        default: break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [videoUrl, togglePlay, seekTo, trimStart, trimEnd])

  // One filter string for the preview canvas and the exported frames, so what
  // is recorded is exactly what was on screen.
  const composedFilter = useMemo(() => {
    const parts: string[] = []
    const preset = FILTERS[activeFilter]
    if (preset) parts.push(preset)
    if (adjust.brightness !== 100) parts.push(`brightness(${adjust.brightness / 100})`)
    if (adjust.contrast !== 100)   parts.push(`contrast(${adjust.contrast / 100})`)
    if (adjust.saturation !== 100) parts.push(`saturate(${adjust.saturation / 100})`)
    // Warmth is sepia plus a hue nudge, which reads as warm or cool without
    // needing a real colour-temperature pass.
    if (adjust.warmth > 0) parts.push(`sepia(${(adjust.warmth / 100) * 0.5})`)
    if (adjust.warmth < 0) parts.push(`hue-rotate(${adjust.warmth * 0.35}deg) saturate(1.05)`)
    return parts.join(' ')
  }, [activeFilter, adjust])

  // ── Canvas frame renderer ───────────────────────────────────────────────────

  // The finished frame, for the preview and for the export alike.
  const paint = useCallback((ctx: CanvasRenderingContext2D, src: Source, t: number, w: number, h: number) => {
    ctx.filter = composedFilter || 'none'
    drawFraming(ctx, src, w, h, { layout: framing, focusX })
    ctx.filter = 'none'
    drawImages(ctx, images, t, w, h)
    drawTextBlock(ctx, {
      text: captionOverlay, position: captionPosition, color: captionColor, size: captionFontSize, box: captionBg,
    }, w, h, getComputedStyle(document.body).fontFamily || 'sans-serif')
  }, [composedFilter, framing, focusX, images, captionOverlay, captionFontSize, captionPosition, captionColor, captionBg])

  const drawFrame = useCallback(() => {
    const v   = videoRef.current
    const ctx = canvasRef.current?.getContext('2d')
    if (!v || !ctx || v.readyState < 2) return
    paint(ctx, { image: v, w: v.videoWidth, h: v.videoHeight }, v.currentTime, CANVAS_W, CANVAS_H)
  }, [paint])

  useEffect(() => {
    if (!isPlaying || !videoRef.current) return
    const loop = () => { drawFrame(); animRef.current = requestAnimationFrame(loop) }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
  }, [isPlaying, drawFrame])

  // While paused, redraw when a filter or text overlay changes (drawFrame is
  // rebuilt whenever one does), so the preview shows the edit straight away.
  useEffect(() => {
    if (!isPlaying) drawFrame()
  }, [isPlaying, drawFrame])

  // ── Export ──────────────────────────────────────────────────────────────────

  // createMediaElementSource can only ever be called once per element; calling
  // it a second time throws and takes the whole export with it. Cached so a
  // second post attempt in the same session still works.
  const audioGraphRef = useRef<{ ctx: AudioContext; gain: GainNode; dest: MediaStreamAudioDestinationNode } | null>(null)

  // Safari's canvas ignores filters. The preview is the same canvas, so what
  // shows there is what the file gets; the Look tab says so.
  const [canvasFilters] = useState(() => typeof CanvasRenderingContext2D === 'undefined' || 'filter' in CanvasRenderingContext2D.prototype)

  /** Has the creator actually changed anything? */
  const hasEdits =
    trimStart > 0.05 ||
    (videoDuration > 0 && trimEnd < videoDuration - 0.05) ||
    activeFilter !== 'None' ||
    !adjustDefault ||
    captionOverlay.trim().length > 0 ||
    volume !== 100 ||
    framing !== 'original' ||
    images.length > 0 ||
    voices.length > 0

  // TikTok accepts MP4 and MOV. MediaRecorder's universal format is WebM, which
  // TikTok rejects, so re-encoding is only possible where the browser can record
  // H.264. Chrome and Edge can; Firefox currently cannot.
  const pickMp4Mime = (): string | null => {
    if (typeof MediaRecorder === 'undefined') return null
    const candidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4',
    ]
    for (const m of candidates) {
      if (MediaRecorder.isTypeSupported(m)) return m
    }
    return null
  }

  /**
   * The recorder, for a browser without frame-by-frame export (lib/video/finish.ts
   * tries that first).
   *
   * Everything in this studio used to be preview only: `const uploadBlob =
   * videoFile` sent the untouched original to TikTok, so the trim, the filter,
   * the caption overlay and the volume changed what the creator saw here and
   * nothing about what their followers saw. This plays the kept region back
   * through the same drawFrame the preview uses, records the canvas, and mixes
   * the audio at the chosen volume.
   */
  const exportEditedVideo = useCallback(async (mimeType: string): Promise<Blob> => {
    const v = videoRef.current
    const canvas = canvasRef.current
    if (!v || !canvas) throw new Error('Nothing to export')

    const stream = canvas.captureStream(30)

    // Audio, at the chosen volume. A silent TikTok is not worth shipping, but a
    // failure to route audio should not lose the whole post either.
    try {
      if (!audioGraphRef.current) {
        const ctx = new AudioContext()
        const src = ctx.createMediaElementSource(v)
        const gain = ctx.createGain()
        const dest = ctx.createMediaStreamDestination()
        src.connect(gain)
        gain.connect(dest)
        gain.connect(ctx.destination)
        audioGraphRef.current = { ctx, gain, dest }
      }
      const g = audioGraphRef.current
      // The element's own volume already carries the slider and the dip under a
      // recording (useVoicePreview), and it reaches this graph. Setting it here
      // as well made a 50% video come out at 25%.
      g.gain.gain.value = 1
      if (g.ctx.state === 'suspended') await g.ctx.resume()
      g.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t))
    } catch (e) {
      console.warn('[tiktok] audio capture failed, exporting video only', e)
    }

    const chunks: Blob[] = []
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 })
    recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data) }

    const finished = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/mp4' }))
      recorder.onerror = () => reject(new Error('Recording failed partway through'))
    })

    // Seek to the in point and wait for the frame to actually be there.
    v.currentTime = trimStart
    await new Promise<void>(resolve => {
      const onSeeked = () => { v.removeEventListener('seeked', onSeeked); resolve() }
      v.addEventListener('seeked', onSeeked)
      setTimeout(resolve, 3000)
    })

    let raf = 0
    const stopAll = () => {
      cancelAnimationFrame(raf)
      v.pause()
      if (recorder.state !== 'inactive') recorder.stop()
    }

    recorder.start(100)
    await v.play()
    const graph = audioGraphRef.current
    if (graph) {
      for (const clip of voices) {
        const wait = clip.at - v.currentTime
        if (wait < -clip.buffer.duration || clip.at >= trimEnd) continue
        const node = graph.ctx.createBufferSource()
        const gain = graph.ctx.createGain()
        gain.gain.value = clip.gain
        node.buffer = clip.buffer
        node.connect(gain).connect(graph.dest)
        node.start(graph.ctx.currentTime + Math.max(0, wait), Math.max(0, -wait))
      }
    }

    const loop = () => {
      drawFrame()
      if (v.currentTime >= trimEnd || v.ended) { stopAll(); return }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    // Hard ceiling, so a stalled element cannot leave the recorder running and
    // the button spinning forever.
    const guard = setTimeout(stopAll, (trimEnd - trimStart + 10) * 1000)
    const blob = await finished
    clearTimeout(guard)
    return blob
  }, [trimStart, trimEnd, voices, drawFrame])

  /** The finished file, edits and all, with the progress on screen. */
  const makeFinished = useCallback(async (): Promise<Blob> => {
    const v = videoRef.current
    if (!v || !videoFile) throw new Error('Nothing to export')
    v.pause()
    setIsPlaying(false)
    setMaking(0)
    try {
      const mp4 = pickMp4Mime()
      const size = outputSize(v.videoWidth, v.videoHeight)
      return await finishVideo({
        file: videoFile,
        segments: [{ start: trimStart, end: trimEnd }],
        ...size,
        draw: (ctx, src, t) => paint(ctx, src, t, size.width, size.height),
        volume: volume / 100,
        voices: voices.map(c => ({
          at: c.at, gain: c.gain, sampleRate: c.buffer.sampleRate,
          channels: Array.from({ length: c.buffer.numberOfChannels }, (_, i) => c.buffer.getChannelData(i)),
        })),
        duck,
        // YouTube uploads are capped at 50 MB here, so a Short has to come out under it.
        mustFit: ytConnected === true && ytOn && scheduleMode !== 'drafts' && trimEnd - trimStart <= 180,
        onProgress: share => setMaking(Math.round(share * 100)),
      }, 'studio', mp4 ? () => exportEditedVideo(mp4) : undefined)
    } finally {
      setMaking(null)
    }
  }, [videoFile, trimStart, trimEnd, volume, voices, duck, paint, exportEditedVideo, ytConnected, ytOn, scheduleMode])

  // Hand the creator the finished video, edits included. Once it is on disk it
  // survives anything, and Browse files takes it straight back.
  const saveCopy = useCallback(async () => {
    if (!videoFile) return
    setSaveError('')
    const name = (videoFile.name || 'video').replace(/\.[^.]+$/, '')
    if (!hasEdits) { download(videoFile, videoFile.name || `${name}.mp4`); return }
    const releaseScreen = await keepScreenOn()
    try { download(await makeFinished(), `${name}-edited.mp4`) }
    catch (e) { setSaveError(e instanceof Error ? e.message : 'The video would not save. Try again.') }
    finally { releaseScreen() }
  }, [videoFile, hasEdits, makeFinished])

  // ── Recording a voice ───────────────────────────────────────────────────────

  // The video runs silently under a take, so its own sound can't reach the
  // microphone, from the playhead (or the start of the clip).
  const rollForVoice = useCallback(async () => {
    const v = videoRef.current
    if (!v) throw new Error('No video')
    v.pause()
    const at = v.currentTime < trimStart || v.currentTime > trimEnd - 0.3 ? trimStart : v.currentTime
    v.muted = true
    if (Math.abs(v.currentTime - at) > 0.01) {
      v.currentTime = at
      await new Promise<void>(resolve => {
        const done = () => { v.removeEventListener('seeked', done); resolve() }
        v.addEventListener('seeked', done)
        setTimeout(done, 2000)
      })
    }
    await v.play()
    setIsPlaying(true)
    return { at, startedAt: performance.now() }
  }, [trimStart, trimEnd])

  const cutForVoice = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    v.pause()
    v.muted = false
    setIsPlaying(false)
  }, [])

  const playhead = useCallback(() => videoRef.current?.currentTime ?? 0, [])
  const takeRoom = useCallback(() => Math.max(0.5, trimEnd - (videoRef.current?.currentTime ?? 0)), [trimEnd])

  // ── File handling ───────────────────────────────────────────────────────────

  // TikTok caps duration per account, and it is not always 10 minutes. This
  // callback used to have no dependencies, so it kept the default limit from
  // the first render, before the account's real one arrived, and its message
  // said "10 minutes" whatever the account allowed.
  const maxDurationSec = limits.maxDurationSec
  const handleFile = useCallback((file: File) => {
    setFileError(null)
    // How long the picker took to hand the file over (a phone may spend a while
    // preparing a large video), when it was our picker and not a drop.
    const pick: TrackParams = pickerOpenedAt.current !== null ? { pick_ms: Date.now() - pickerOpenedAt.current } : {}
    pickerOpenedAt.current = null
    if (!ACCEPTED_FORMATS.includes(file.type)) {
      setFileError('Only MP4 and MOV files are supported.')
      track('tiktok_video_rejected', { reason: 'format', type: file.type || 'unknown', ...pick })
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError(`File too large. Max 500 MB (yours: ${formatBytes(file.size)}).`)
      track('tiktok_video_rejected', { reason: 'too_large', mb: Math.round(file.size / 1e6), ...pick })
      return
    }

    const url = URL.createObjectURL(file)
    const tempVideo = document.createElement('video')
    tempVideo.src = url
    // A file this browser cannot decode (an iPhone's HEVC video in some Android
    // browsers, say) used to do nothing at all: no error, no video, the same
    // empty stage, because only the success path was handled.
    tempVideo.onerror = () => {
      setFileError('This browser could not open that video. Try another one, or save it as an MP4.')
      track('tiktok_video_rejected', { reason: 'unreadable', type: file.type || 'unknown', mb: Math.round(file.size / 1e6), ...pick })
      URL.revokeObjectURL(url)
    }
    tempVideo.onloadedmetadata = () => {
      if (tempVideo.duration < MIN_DURATION_S) {
        setFileError(`Video too short. Minimum ${MIN_DURATION_S} seconds.`)
        track('tiktok_video_rejected', { reason: 'too_short', seconds: Math.round(tempVideo.duration), ...pick })
        URL.revokeObjectURL(url)
        return
      }
      if (tempVideo.duration > maxDurationSec) {
        setFileError(`Video too long. Your TikTok account allows up to ${formatTime(maxDurationSec)} (yours: ${formatTime(tempVideo.duration)}).`)
        track('tiktok_video_rejected', { reason: 'too_long', seconds: Math.round(tempVideo.duration), limit: maxDurationSec, ...pick })
        URL.revokeObjectURL(url)
        return
      }
      setVideoFile(file)
      setVideoUrl(url)
      setTrimStart(0)
      setTrimEnd(tempVideo.duration)
      setCurrentTime(0)
      setIsPlaying(false)
      // The last video's cover time and frames must not carry over: a cover
      // past the new video's end is a timestamp TikTok can't use.
      setFrames([])
      setCoverTime(null)
      setCoverAuto(false)
      track('tiktok_video_added', { seconds: Math.round(tempVideo.duration), mb: Math.round(file.size / 1e6), ...pick })
    }
  }, [maxDurationSec])

  // A clip made in the clip maker. Straight in when the person has just come
  // from there (or from connecting TikTok to post it); offered otherwise, since
  // a clip from days ago shouldn't open by itself.
  const noVideo = (choice: 'words' | 'photos' | 'clips' | 'plan') => track('studio_no_video', { choice })
  const [clipWaiting, setClipWaiting] = useState<ClipHandoff | null>(null)
  // Clips saved together wait behind it, and are offered after each post.
  const [clipsLeft, setClipsLeft] = useState(0)
  const takeClip = useCallback((c: ClipHandoff) => {
    setClipWaiting(null)
    handleFile(new File([c.blob], c.name, { type: 'video/mp4' }))
    if (c.caption) setPostCaption(c.caption)
    if (c.hashtags.length) setHashtags(c.hashtags)
    void clearHandoff()
  }, [handleFile])
  const clipChecked = useRef(false)
  useEffect(() => {
    if (clipChecked.current) return
    clipChecked.current = true
    void waitingClip().then(async c => {
      setClipsLeft(await clipsAfter())
      if (!c) return
      if (viaClip.current || viaConnect.current || viaOnboarding.current) takeClip(c)
      else setClipWaiting(c)
    })
  }, [takeClip])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }, [handleFile])

  // ── AI hashtag suggestions ──────────────────────────────────────────────────

  const suggestHashtags = useCallback(async () => {
    if (!postCaption) return
    setAiHashtagLoading(true)
    try {
      const res  = await fetch('/api/ai/hashtags', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ content: postCaption, platform: 'tiktok' }),
      })
      const data = await res.json()
      if (data.hashtags) {
        // Skip what the caption or the box already has.
        const newTags = tagsToAppend(postCaption, data.hashtags as string[])
          .filter(t => !hashtags.some(h => h.toLowerCase() === t.toLowerCase()))
        setHashtags(prev => [...prev, ...newTags].slice(0, 30))
      }
    } catch {
      // non-fatal
    } finally {
      setAiHashtagLoading(false)
    }
  }, [postCaption, hashtags])

  // ── Export + upload + post ──────────────────────────────────────────────────

  // `modeOverride` lets "Send to TikTok drafts instead" retry in drafts mode
  // right away, without waiting for the scheduleMode state update to land.
  const handlePost = useCallback(async (modeOverride?: 'now' | 'schedule' | 'drafts') => {
    if (!videoFile || !videoUrl) return
    const mode = modeOverride ?? scheduleMode
    setPostError(null)
    setPostRemedy(null)
    setPackNotice(null)
    setUploading(true)
    // A phone that locks its screen mid-upload cuts the upload off.
    const releaseScreen = await keepScreenOn()

    // Where a failure happened, for the funnel. Moved forward as each step starts.
    let stage = hasEdits ? 'export' : 'upload'
    let tiktokCode = ''
    // Pieces sent again after a dropped connection or a TikTok 5xx.
    let resent = 0
    track('tiktok_post_attempted', { mode })

    try {
      // Send what they actually made. This was `const uploadBlob = videoFile`,
      // so the original was uploaded untouched and every edit in this studio
      // was decorative — the trim, the filter, the caption and the volume all
      // changed the preview and nothing else.
      //
      // An untouched video is still uploaded byte for byte when nothing was
      // edited: that is faster, lossless, and re-encoding it would only lose
      // quality for no reason.
      let uploadBlob: Blob = videoFile
      let mimeType = videoFile.type === 'video/quicktime' ? 'video/mp4' : videoFile.type

      if (hasEdits) {
        uploadBlob = await makeFinished()
        if (!uploadBlob || uploadBlob.size < 1024) {
          throw new Error('The edited video came out empty. Try again, or post the original without edits.')
        }
        mimeType = 'video/mp4'
      }

      // The same video to YouTube Shorts, once TikTok has it (lib/tiktok-youtube.ts).
      // Its own copy in storage: the TikTok staging file is TikTok's to pull and
      // is not kept. Runs after the TikTok success screen shows, and reports there.
      const ytType = hasEdits ? 'video/mp4' : (videoFile.type || 'video/mp4')
      const ytWanted = mode !== 'drafts' && ytConnected === true && ytOn
        && !youtubeCrossPostProblem({ size: uploadBlob.size, type: ytType })
      const ytBlob = uploadBlob
      const sendYouTube = async () => {
        let ytStage = 'upload'
        setYtResult({ state: 'sending' })
        try {
          const file = new File([ytBlob], youtubeFileName(ytType), { type: ytType === 'video/mov' ? 'video/quicktime' : ytType })
          const up = await uploadMediaFile(file)
          if (!up.ok) throw new Error(up.error)
          ytStage = 'create'
          const scheduledIso = mode === 'schedule' && scheduledAt ? new Date(scheduledAt).toISOString() : null
          const res = await fetch('/api/posts/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(youtubePostBody({
              caption: postCaption, hashtags, videoUrl: up.url,
              scheduledAtIso: scheduledIso, workspaceId: activeWorkspace?.id ?? null, youtube: ytDetails,
            })),
          })
          const data = await readJson(res)
          if (!res.ok) throw new Error(String(data.error || `YouTube post failed (${res.status})`))
          setYtResult({ state: data.sentToClient ? 'client' : scheduledIso ? 'scheduled' : 'sent' })
          track('tiktok_youtube_crosspost', { mode, ok: true })
        } catch (e: unknown) {
          const message = e instanceof Error ? e.message : 'Something went wrong'
          setYtResult({ state: 'failed', message })
          track('tiktok_youtube_crosspost', { mode, ok: false, stage: ytStage, detail: message.slice(0, 140) })
        }
      }

      // Scheduled posts cannot go to TikTok now. TikTok's Direct Post API has
      // no "publish later" parameter -- it publishes (or, unaudited, privately
      // posts) the moment the upload completes. This used to call TikTok via
      // FILE_UPLOAD unconditionally regardless of schedule mode, so every
      // "Schedule" click actually posted immediately and then lied about it on
      // the success screen. The Inngest cron that was supposed to publish it
      // later found no stored video (FILE_UPLOAD never keeps one) and marked an
      // already-published post "failed".
      //
      // A scheduled post is instead staged in our own storage now and handed to
      // TikTok by that same cron at the scheduled time via PULL_FROM_URL --
      // infrastructure that already existed (upload-url + /api/tiktok/post) but
      // was never wired to this button.
      if (mode === 'schedule') {
        // The month's TikTok videos and the pack, checked before anything
        // uploads: a refusal used to come after the whole video had gone to
        // storage. /api/tiktok/post still checks; this only saves the upload.
        stage = 'room'
        const roomRes  = await fetch('/api/tiktok/pack')
        const roomData = await readJson(roomRes)
        if (roomRes.ok && roomData.canSchedule === false) {
          tiktokCode = 'quota_exhausted'
          setPostRemedy('tiktok_pack')
          throw new Error(String(roomData.message || "This month's TikTok videos are used."))
        }

        stage = 'stage_upload'
        const urlRes  = await fetch(`/api/tiktok/upload-url?size=${uploadBlob.size}`)
        const urlData = await readJson(urlRes)
        if (!urlRes.ok) {
          tiktokCode = String(urlData.code ?? `http_${urlRes.status}`)
          throw new Error(String(urlData.error || 'Failed to prepare upload'))
        }
        const { signedUrl, path, publicUrl } = urlData as { signedUrl: string; path: string; publicUrl: string }

        // Resent once after a dropped connection or a 5xx, and storage's own
        // reason when it refuses. This said only "Video upload failed (400)".
        const staged = await putStagedVideo({ url: signedUrl, blob: uploadBlob, mimeType })
        if (!staged.ok) {
          tiktokCode = staged.code
          throw new Error(staged.message)
        }

        setUploading(false)
        setPosting(true)

        stage = 'schedule'
        const scheduleRes = await fetch('/api/tiktok/post', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({
            workspace_id:           accountWs,
            // The account on the screen, so a scheduled video can't go to another.
            open_id:                creator?.open_id ?? null,
            video_url:              publicUrl,
            video_storage_path:     path,
            video_size_bytes:       uploadBlob.size,
            video_duration_seconds: videoDuration,
            post_caption:           postCaption,
            hashtags,
            caption_overlay:        captionOverlay,
            caption_position:       captionPosition,
            caption_color:          captionColor,
            active_filter:          activeFilter,
            privacy_level:          privacyLevel,
            disable_duet:           disableDuet,
            disable_comment:        disableComment,
            disable_stitch:         disableStitch,
            brand_content_toggle:   brandedContent,
            brand_organic_toggle:   yourBrand,
            // scheduledAt is a <input type="datetime-local"> value: wall-clock
            // text with no timezone, meant as the browser's local time. Every
            // other scheduler in the app (Compose, Bulk Scheduler) converts
            // this through `new Date(...)` before sending, which reads it as
            // local and emits a real UTC instant. This route sent the raw
            // string instead, so Postgres stored "12:00" as 12:00 UTC -- five
            // hours early for an Eastern user. Found Nov 13, 2026: a week of
            // promo posts typed for noon and 6pm were scheduled for 7am and
            // 1pm instead.
            scheduled_at:           scheduledAt ? new Date(scheduledAt).toISOString() : scheduledAt,
            // The planned TikTok this video fills, whose row the route reuses.
            slot_id:                activeSlot?.id ?? null,
          }),
        })
        const scheduleData = await readJson(scheduleRes)
        if (!scheduleRes.ok) {
          tiktokCode = String(scheduleData.code ?? `http_${scheduleRes.status}`)
          if (scheduleData.quota_exhausted) setPostRemedy('tiktok_pack')
          throw new Error(String(scheduleData.error || 'Failed to schedule TikTok post'))
        }

        track('tiktok_post_done', { mode })
        if (activeSlot) {
          // The route turned the slot into this scheduled post (and recorded tiktok_slot_video_added).
          setSlots(prev => prev.filter(s => s.id !== activeSlot.id))
          setActiveSlot(null)
        }
        setPostSuccess(true)
        if (ytWanted) void sendYouTube()
        return
      }

      // Step 1: Initialize FILE_UPLOAD with TikTok
      stage = 'init'
      const initRes = await fetch('/api/tiktok/init-upload', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          workspace_id:    accountWs,
          open_id:         creator?.open_id ?? null,
          video_size:      uploadBlob.size,
          post_caption:    postCaption,
          hashtags,
          privacy_level:   privacyLevel,
          // TikTok labels the post from these two. Sending them is what makes
          // the disclosure shown in the UI actually mean something.
          brand_content_toggle: brandedContent,
          brand_organic_toggle: yourBrand,
          disable_duet:    disableDuet,
          disable_comment: disableComment,
          disable_stitch:  disableStitch,
          // Relative to the trimmed clip, which is what gets uploaded — not to
          // the original file the creator dropped in.
          video_cover_timestamp_ms:
            coverTime === null ? 0 : Math.max(0, Math.round((coverTime - trimStart) * 1000)),
          destination: mode === 'drafts' ? 'inbox' : 'direct',
        }),
      })
      const initData = await readJson(initRes)
      if (!initRes.ok) {
        tiktokCode = String(initData.code ?? `http_${initRes.status}`)
        if (initData.remedy === 'drafts_or_private') setPostRemedy('drafts_or_private')
        throw new Error(String(initData.error || 'Failed to initialize TikTok upload'))
      }
      const { upload_url, publish_id, open_id, full_caption } = initData as {
        upload_url: string; publish_id: string; open_id: string; full_caption: string
      }
      // The pieces init-upload told TikTok to expect (lib/tiktok-chunks.ts).
      const plan = {
        chunk_size:        Number(initData.chunk_size) || uploadBlob.size,
        total_chunk_count: Number(initData.total_chunk_count) || 1,
      }

      // Step 2: PUT the file to TikTok's upload URL, piece by piece, in order.
      // The file goes from the browser straight to TikTok, so a dropped
      // connection throws ("Load failed" on Safari). A dropped piece is now
      // sent again instead of failing the whole video (lib/tiktok-upload.ts).
      stage = 'upload'
      const ranges = tiktokChunkRanges(uploadBlob.size, plan)
      if (ranges.length > 1) setUploadPercent(0)
      const sent = await uploadToTiktok({
        url: upload_url, blob: uploadBlob, mimeType, ranges,
        onProgress: (done, total) => {
          if (ranges.length > 1) setUploadPercent(Math.min(100, Math.round((done / total) * 100)))
        },
      })
      resent = sent.resent
      if (!sent.ok) {
        tiktokCode = sent.code
        throw new Error(sent.message)
      }

      setUploading(false)
      setPosting(true)

      // Step 3: Record the post and count it. TikTok already has the video, so
      // this finishes even if the page goes away, and is resent if its answer
      // is lost (lib/tiktok-upload.ts).
      stage = 'confirm'
      const confirmed = await confirmTiktokUpload({
        body: {
          publish_id,
          open_id,
          full_caption,
          workspace_id:           accountWs,
          video_size_bytes:       uploadBlob.size,
          video_duration_seconds: videoDuration,
          post_caption:           postCaption,
          hashtags,
          caption_overlay:        captionOverlay,
          caption_position:       captionPosition,
          caption_color:          captionColor,
          active_filter:          activeFilter,
          privacy_level:          privacyLevel,
          disable_duet:           disableDuet,
          disable_comment:        disableComment,
          disable_stitch:         disableStitch,
          // What TikTok was told at init-upload. The inbox endpoint takes no
          // post_info, so a draft carries no disclosure; the creator sets it in
          // the TikTok app.
          brand_content_toggle:   mode === 'drafts' ? false : brandedContent,
          brand_organic_toggle:   mode === 'drafts' ? false : yourBrand,
          // scheduleMode === 'schedule' returns before this point, so this call
          // only ever runs for an immediate Post Now or a Send to drafts.
          scheduled_at:           null,
        },
      })
      if (!confirmed.ok) {
        tiktokCode = confirmed.code
        throw new Error(confirmed.message)
      }

      track('tiktok_post_done', {
        mode, ...(resent && { resent }), ...(confirmed.resent && { confirm_resent: confirmed.resent }),
      })
      if (activeSlot) {
        // Posted now or sent to drafts, so the plan is done: confirm-upload
        // kept its own row for the video, and the slot goes.
        const done = activeSlot
        track('tiktok_slot_video_added', { mode })
        setSlots(prev => prev.filter(s => s.id !== done.id))
        setActiveSlot(null)
        void fetch(`/api/tiktok/slots/${done.id}`, { method: 'DELETE', keepalive: true }).catch(() => {})
      }
      setPostSuccess(true)
      if (ytWanted) void sendYouTube()

      // Uploading the bytes is not publishing. TikTok returns 200 for the
      // transfer and then decides separately whether the video is acceptable —
      // length, format, copyrighted audio, and so on. Nothing used to ask, so
      // the studio claimed success for videos TikTok silently rejected.
      if (publish_id) {
        setPublishState('checking')
        const started = Date.now()
        const poll = async (): Promise<void> => {
          // Two minutes is well past normal processing. Beyond that, saying we
          // do not know yet is honest; claiming success is not. The server
          // keeps checking from here (settleTiktokPublishes) and notifies the
          // creator when TikTok answers.
          if (Date.now() - started > STUDIO_POLL_MS) { setPublishState('unknown'); return }
          try {
            const r = await fetch('/api/tiktok/publish-status', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ publish_id }),
            })
            const d = await r.json()
            if (d.status === 'published') { setPublishState('live'); return }
            // Landing in the creator's drafts is the finish line for an inbox
            // upload, not a staging step. Without this the poll ran its full
            // two minutes and then reported "still processing" about a video
            // that was already sitting in TikTok waiting to be posted.
            if (d.status === 'in_drafts') { setPublishState('drafted'); return }
            if (d.status === 'failed') {
              setPublishReason(d.reason ?? null)
              setPublishState('rejected')
              track('tiktok_post_failed', { mode, stage: 'tiktok_processing', code: String(d.reason ?? '').slice(0, 60) })
              return
            }
          } catch { /* a dropped check is not a failed post; try again */ }
          setTimeout(() => { void poll() }, 4000)
        }
        void poll()
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong'
      setPostError(msg)
      // The message too: on Nov 9 a new user failed at init and then at upload,
      // and the funnel could only say which step, never why.
      track('tiktok_post_failed', {
        mode, stage, detail: msg.slice(0, 140), ...(tiktokCode && { code: tiktokCode }), ...(resent && { resent }),
      })
    } finally {
      releaseScreen()
      setUploadPercent(null)
      setUploading(false)
      setPosting(false)
    }
  }, [
    videoFile, videoUrl, trimStart,
    hasEdits, makeFinished, coverTime, videoDuration,
    postCaption, hashtags, captionOverlay, captionPosition, captionColor,
    activeFilter, privacyLevel, disableDuet, disableComment,
    disableStitch, brandedContent, yourBrand, scheduleMode, scheduledAt,
    activeSlot, ytConnected, ytOn, ytDetails, activeWorkspace, accountWs, creator?.open_id,
  ])

  // ── TikTok slots ────────────────────────────────────────────────────────────

  const loadSlots = useCallback(async () => {
    try {
      const res = await fetch('/api/tiktok/slots')
      if (!res.ok) return
      const d = await readJson(res)
      if (Array.isArray(d.slots)) setSlots(d.slots as TiktokSlot[])
    } catch { /* the list is a convenience; the reminder still goes out */ }
  }, [])

  const slotsWanted = !!(initialConnected || creator?.connected)
  useEffect(() => {
    if (slotsWanted) void loadSlots()
  }, [slotsWanted, loadSlots])

  // Fill a planned TikTok: its caption and time go into the post form, and the
  // picker opens inside the same press so a phone allows it.
  const addVideoToSlot = (slot: TiktokSlot) => {
    setActiveSlot(slot)
    setJustSavedSlot(null)
    setPostCaption(slot.caption)
    setHashtags([])
    setScheduleMode('schedule')
    const at = Date.parse(slot.scheduled_at)
    // A missed or nearly due slot asks for a new time instead of keeping its old one.
    setScheduledAt(!slot.missed && at > Date.now() + 10 * 60 * 1000 ? slotLocalInputValue(new Date(at)) : '')
    openPicker()
  }

  const deleteSlot = async (slot: TiktokSlot) => {
    if (!window.confirm('Delete this planned TikTok? Its caption goes too.')) return
    const res = await fetch(`/api/tiktok/slots/${slot.id}`, { method: 'DELETE' }).catch(() => null)
    if (res?.ok) {
      setSlots(prev => prev.filter(s => s.id !== slot.id))
      if (activeSlot?.id === slot.id) setActiveSlot(null)
    } else {
      const d = res ? await readJson(res) : {}
      window.alert(String(d.error || 'Could not delete that. Try again.'))
    }
  }

  const sendToDraftsInstead = useCallback(() => {
    setScheduleMode('drafts')
    void handlePost('drafts')
  }, [handlePost])

  // ── TikTok pack ─────────────────────────────────────────────────────────────

  // Where the creator stands for scheduling, for the line under the date.
  const loadScheduleRoom = useCallback(async () => {
    try {
      const res = await fetch('/api/tiktok/pack')
      if (!res.ok) return
      const d = await readJson(res)
      if (typeof d.monthly === 'number' && typeof d.used === 'number' && typeof d.packVideos === 'number') {
        setScheduleRoom({ monthly: d.monthly, used: d.used, packVideos: d.packVideos })
      }
    } catch { /* only a hint: the routes still check */ }
  }, [])

  useEffect(() => {
    if (scheduleMode === 'schedule') void loadScheduleRoom()
  }, [scheduleMode, loadScheduleRoom])

  // Coming back from the checkout tab: the pack may be paid now.
  useEffect(() => {
    if (packNotice !== 'waiting') return
    const onFocus = () => { void loadScheduleRoom() }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [packNotice, loadScheduleRoom])

  // Stripe sends the checkout tab back here with ?pack=purchased. Read from
  // window.location, not useSearchParams, so the page isn't rendered in the
  // browser only for this.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('pack') !== 'purchased') return
    setPackNotice('paid')
    setScheduleMode('schedule')
    params.delete('pack')
    const query = params.toString()
    window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`)
  }, [])

  // Checkout opens in a new tab: the video being made here lives only in this
  // tab's memory, and leaving the page would throw it away.
  const buyTiktokPack = useCallback(async () => {
    setPackBusy(true)
    track('tiktok_pack_clicked', { from: postRemedy === 'tiktok_pack' ? 'refusal' : 'schedule_line' })
    // Opened inside the press, before any await, so pop-up blockers allow it.
    const checkoutTab = window.open('', '_blank')
    if (checkoutTab) checkoutTab.opener = null
    try {
      const res  = await fetch('/api/tiktok/pack', { method: 'POST' })
      const data = await readJson(res)
      if (res.ok && typeof data.url === 'string') {
        if (checkoutTab) {
          checkoutTab.location.href = data.url
          setPostError(null)
          setPostRemedy(null)
          setPackNotice('waiting')
        } else {
          window.location.href = data.url
        }
        return
      }
      checkoutTab?.close()
      setPostError(String(data.error || 'Could not open checkout. Try again in a minute.'))
    } catch {
      checkoutTab?.close()
      setPostError('Could not open checkout. Try again in a minute.')
    } finally {
      setPackBusy(false)
    }
  }, [postRemedy])

  // ── Derived ─────────────────────────────────────────────────────────────────

  // What may still block a post (disclosure, audience, schedule time) is
  // decided in one place, postBlocker in lib/tiktok-studio.ts, which the
  // panel reads. This file used to keep a second copy that nothing used.
  const isWorking  = uploading || posting || making !== null
  // The same string the routes send, so the counter can't disagree with TikTok.
  const charCount  = fullTikTokCaption(postCaption, hashtags).length

  // Shared props object for PostSettingsPanel
  const postPanelProps: PostSettingsPanelProps = {
    postCaption, setPostCaption, charCount,
    hashtags, setHashtags, hashtagInput, setHashtagInput,
    aiHashtagLoading, suggestHashtags,
      privacyLevel, setPrivacyLevel,
    limits, commercial, setCommercial, yourBrand, setYourBrand, brandedContent, setBrandedContent,
    disableDuet, setDisableDuet,
    disableStitch, setDisableStitch,
    disableComment, setDisableComment,
    scheduleMode, setScheduleMode,
    scheduledAt, setScheduledAt,
    postError, postRemedy, sendToDraftsInstead, videoUrl, isWorking, uploading, making, posting, uploadPercent,
    buyTiktokPack: () => { void buyTiktokPack() }, packBusy, packNotice, scheduleRoom,
    accountName: creator?.account_name ?? null,
    accounts: creator?.accounts ?? [], accountId: creator?.account_id ?? null, chooseAccount,
    // Wrapped: the panel passes this straight to onClick, and the click event
    // must not arrive as handlePost's mode override.
    handlePost: () => { void handlePost() },
    youtube: {
      connected: ytConnected, on: ytOn, setOn: setYtOn,
      details: ytDetails, setDetails: setYtDetails,
      content: youtubeTextFrom(postCaption, hashtags),
      problem: videoFile ? youtubeCrossPostProblem({ size: videoFile.size, type: videoFile.type || 'video/mp4' }) : null,
      videoSeconds: videoDuration,
      mode: scheduleMode,
    },
  }

  // Phones: the post form is a tab under the video, and the editor opens on
  // Filters. This takes the creator there from the "Next" bar.
  const openPostTab = () => {
    setToolTab('post')
    requestAnimationFrame(() => {
      document.getElementById('studio-tools')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  // ── Loading / not-connected / success screens ───────────────────────────────

  // Until TikTok answers creator_info, go by what our database said on the
  // server (initialConnected). If TikTok then disagrees (a token it revoked),
  // the answer wins and the screen switches. The spinner is only for a caller
  // that gave no hint.
  const connectedNow = creatorLoading ? initialConnected : !!creator?.connected

  if (connectedNow === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-void">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#fe2c55] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-ink-muted">Checking TikTok connection…</p>
        </div>
      </div>
    )
  }

  if (!connectedNow) {
    return (
      <div className="min-h-dvh bg-void flex">
        <Sidebar />
        <div className="md:ml-56 flex-1 min-w-0 flex items-center justify-center p-8">
          <div className="max-w-md w-full text-center">
            <div className="w-20 h-20 rounded-2xl bg-[#fe2c55]/10 border border-[#fe2c55]/20 flex items-center justify-center mx-auto mb-6">
              <Music className="w-9 h-9 text-[#fe2c55]" strokeWidth={1.5} />
            </div>
            <h1 className="text-2xl font-extrabold text-white mb-2">Video Studio</h1>
            <p className="text-ink-muted mb-8 text-sm leading-relaxed">
              Connect your TikTok account to edit, trim, and publish videos directly from SocialMate.
            </p>
            <a
              href="/api/tiktok/auth"
              className="inline-flex items-center gap-2 bg-[#fe2c55] text-white font-bold px-8 py-3.5 rounded-2xl hover:opacity-90 transition-all text-sm shadow-lg shadow-[#fe2c55]/20"
            >
              Connect TikTok →
            </a>
            <p className="text-xs text-ink-faint mt-4">
              Uses TikTok Login Kit + Content Posting API. Your credentials are never stored in plain text.
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Studio as it was before the last video. The day and time stay for the next one.
  const startAnother = () => {
    setPrivacyLevel('') // TikTok wants this picked for every video
    setPostSuccess(false)
    setYtResult(null)
    setYtDetails(d => ({ ...d, title: '' }))
    setVideoFile(null)
    setVideoUrl(null)
    setPostCaption('')
    setHashtags([])
    setCaptionOverlay('')
    setImages([])
    setVoices([])
    setFraming('original')
    setActiveFilter('None')
    setAdjust({ brightness: 100, contrast: 100, saturation: 100, warmth: 0 })
    setFrames([])
    setCoverTime(null)
    setCoverAuto(false)
    setActiveSlot(null)
    setNextPlanOpen(false)
    setNextPlanned(null)
    void loadSlots()
  }
  const postNextClip = async () => {
    const c = await nextClip()
    if (!c) { setClipsLeft(0); return }
    track('clip_to_post', { where: 'studio', to: 'studio', after: 'next', count: clipsLeft })
    startAnother()
    if (scheduleMode === 'schedule' && scheduledAt) {
      const next = new Date(scheduledAt)
      next.setDate(next.getDate() + 1)
      setScheduledAt(slotLocalInputValue(next))
    }
    takeClip(c)
    setClipsLeft(await clipsAfter())
  }

  if (postSuccess) {
    return (
      <div className="min-h-dvh bg-void flex">
        <Sidebar />
        <div className="md:ml-56 flex-1 min-w-0 flex items-center justify-center p-8">
          <div className="max-w-md w-full text-center">
            {/* What TikTok actually said, rather than what we hoped. The old
                screen declared the video live the moment the bytes finished
                transferring, which is several steps before TikTok decides
                whether it will accept it at all. */}
            {(() => {
              const scheduled = scheduleMode === 'schedule'
              const tone =
                publishState === 'rejected'
                  ? 'bg-alert/10 border-alert/25 text-alert'
                : publishState === 'drafted'
                  ? 'bg-violet/10 border-violet/25 text-violet'
                : publishState === 'checking' || publishState === 'unknown'
                  ? 'bg-amber/10 border-amber/25 text-amber'
                  : 'bg-jade/10 border-jade/25 text-jade'
              const Icon: LucideIcon =
                publishState === 'rejected' ? XCircle
                : publishState === 'drafted' ? Music
                : publishState === 'checking' ? Loader2
                : publishState === 'unknown' ? HelpCircle
                : CheckCircle2
              const heading =
                scheduled                      ? 'Video scheduled'
                : publishState === 'checking'  ? 'Sent to TikTok'
                : publishState === 'live'      ? 'Published to TikTok'
                : publishState === 'drafted'   ? 'Waiting in your TikTok drafts'
                : publishState === 'rejected'  ? 'TikTok rejected the video'
                : publishState === 'unknown'   ? 'Still processing at TikTok'
                : 'Uploaded to TikTok'
              const body =
                scheduled
                  ? `We'll post it to TikTok on ${new Date(scheduledAt).toLocaleString()}. If anything stops it, you'll get a notification here.`
                : publishState === 'checking'
                  ? 'The upload finished. TikTok can take a few minutes to process a video before it appears on your profile.'
                : publishState === 'live'
                  ? 'TikTok confirmed the video is published.'
                : publishState === 'drafted'
                  // TikTok asks apps to say this: the creator finishes the post
                  // from the inbox notification. It also holds at most 5 of
                  // these unposted in any 24 hours (friendlyTiktokError).
                  ? 'Open the TikTok app on your phone and tap the notification in your inbox to finish it. You can add a sound from their library, then post. TikTok holds at most 5 unposted videos from apps in any 24 hours, so post them as you go.'
                : publishState === 'rejected'
                  ? (publishReason
                      ? tiktokReasonInWords(publishReason)
                      : 'TikTok rejected it without giving a reason. Common causes are length, an unsupported format, or copyrighted audio.')
                : publishState === 'unknown'
                  ? "TikTok has not finished processing yet. It will usually still appear. You can leave this page: we'll keep checking and send you a notification here when TikTok answers."
                  : 'The upload finished.'
              return (
                <>
                  <div className={`w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 border ${tone}`}>
                    <Icon className={`w-9 h-9 ${publishState === 'checking' ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                  </div>
                  <h2 className="text-2xl font-extrabold text-ink-high mb-2">{heading}</h2>
                  <p className={`text-ink-muted text-sm leading-relaxed ${ytResult ? 'mb-3' : 'mb-8'}`}>{body}</p>
                  {ytResult && (
                    <p className={`mb-8 text-sm leading-relaxed ${ytResult.state === 'failed' ? 'text-red-400' : 'text-ink-muted'}`}>
                      {ytResult.state === 'sending'   ? 'YouTube Shorts: sending the same video now. Keep this screen open for a moment.'
                      : ytResult.state === 'scheduled' ? 'YouTube Shorts: scheduled for the same time. It shows in your Queue.'
                      : ytResult.state === 'client'    ? "YouTube Shorts: waiting on your client's page for their okay."
                      : ytResult.state === 'sent'      ? 'YouTube Shorts: uploaded. It shows in your Queue with its link.'
                      : `YouTube Shorts didn't go: ${(ytResult.message ?? 'unknown error').replace(/[.\s]+$/, '')}. Your TikTok is unaffected; you can post it to YouTube from Compose.`}
                    </p>
                  )}
                </>
              )
            })()}
            {clipsLeft > 0 && publishState !== 'rejected' && (
              <button onClick={() => void postNextClip()} className="mb-3 min-h-[48px] w-full rounded-xl bg-[#fe2c55] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#fe2c55]/20 transition-all hover:opacity-90">
                Next clip ({clipsLeft} left)
                {scheduleMode === 'schedule' && <span className="block text-xs font-medium text-white/85">Set for the day after. You can change it.</span>}
              </button>
            )}
            <div className="flex gap-3 justify-center">
              <button
                onClick={startAnother}
                className={`${clipsLeft ? 'bg-raised' : 'bg-[#fe2c55] shadow-lg shadow-[#fe2c55]/20'} text-white font-bold px-6 py-3 rounded-xl text-sm hover:opacity-90 transition-all`}
              >
                Create Another
              </button>
              <Link href="/dashboard" className="bg-raised text-white font-bold px-6 py-3 rounded-xl text-sm hover:bg-raised transition-all">
                Dashboard
              </Link>
            </div>
            {scheduleMode !== 'schedule' && publishState !== 'rejected' && (
              <div className="mt-8 text-left">
                {nextPlanned ? (
                  <p role="status" className="rounded-2xl border border-edge bg-panel p-4 text-sm text-ink-high">
                    Your next TikTok is planned for {formatSlotTime(nextPlanned.scheduled_at)}. We&apos;ll remind you 3 hours before to add the video.
                  </p>
                ) : nextPlanOpen ? (
                  <SlotPlanner
                    workspaceId={accountWs}
                    initialAt={slotTimeNextWeek()}
                    from="after_post"
                    heading="Plan your next one"
                    onCancel={() => setNextPlanOpen(false)}
                    onSaved={slot => {
                      setNextPlanOpen(false)
                      setNextPlanned(slot)
                      setSlots(prev => [...prev, slot].sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at)))
                    }}
                  />
                ) : (
                  <button
                    onClick={() => { setNextPlanOpen(true); track('tiktok_next_plan_opened') }}
                    className="w-full min-h-[48px] rounded-2xl border border-[#fe2c55]/40 bg-[#fe2c55]/10 px-4 py-3 text-left hover:bg-[#fe2c55]/15 transition-colors"
                  >
                    <span className="block text-sm font-bold text-ink-high">Plan your next one</span>
                    <span className="block text-xs text-ink-muted mt-0.5">Write the caption now, same time next week. Add the video when it&apos;s ready.</span>
                  </button>
                )}
              </div>
            )}
            {/* Free plans only, while the deal runs, and never under a rejection.
                Studio is always dark, so the banner's theme colours are pinned
                to dark here (it follows the app theme on the Dashboard). */}
            {publishState !== 'rejected' && (
              <div data-theme="dark" className="mt-8 text-left">
                <BlackFridayBanner plan={plan} from="tiktok_studio" />
              </div>
            )}
            <div className="dark mt-4 text-left">
              <AndroidBetaNote from="studio" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Upload progress overlay ─────────────────────────────────────────────────

  const UploadProgressBanner = isWorking ? (
    <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 px-4 py-3 bg-[#fe2c55] text-white text-sm font-semibold shadow-lg">
      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
      {making !== null
        ? `Making your video (${making}%). Keep this screen open.`
        : uploading
        ? (scheduleMode === 'schedule'
            ? 'Saving your video. Keep this screen open.'
            : `Uploading your video to TikTok${uploadPercent !== null ? ` (${uploadPercent}%)` : ''}. Keep this screen open.`)
        : (scheduleMode === 'schedule' ? 'Scheduling your post…' : 'Publishing your post…')}
    </div>
  ) : null

  // ── Main studio layout ──────────────────────────────────────────────────────

  return (
    <div className="min-h-dvh bg-void flex">
      <Sidebar />
      {UploadProgressBanner}
      {/* At the top, and gone once a video is in: at the bottom it covered the
          button to choose one, then "Next: caption and post". */}
      <Toast message={videoUrl ? '' : connectedToast} type="success" place="top" />

      <div className="md:ml-56 flex-1 min-w-0 flex flex-col">

        {/* ── Header ── pl-16 on phones clears the fixed menu button, which covered the logo. */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 pl-16 pr-4 md:px-6 py-3 bg-void/95 backdrop-blur border-b border-edge/80">
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-sm font-black text-white shrink-0"
              style={{ background: '#fe2c55' }}
            >
              T
            </div>
            <span className="font-extrabold text-white tracking-tight text-sm md:text-base">Video Studio</span>
            <span className="hidden sm:inline text-xs bg-green-500/15 text-green-400 font-bold px-2 py-0.5 rounded-full border border-green-500/20">LIVE</span>
            {videoFile && !postSuccess && (
              <button
                onClick={() => void saveCopy()}
                disabled={isWorking}
                title="This video only exists in this tab. Save it so navigating away cannot lose it."
                className="ml-1 font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-lg border border-edge text-ink-muted hover:text-ink-high hover:border-edge-lit transition-colors disabled:opacity-50"
              >
                {hasEdits ? 'Save video' : 'Save a copy'}
              </button>
            )}
          </div>
          <div className="flex min-w-0 shrink items-center gap-2 md:gap-3">
            {creator?.avatar_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={creator.avatar_url} alt="" className="hidden sm:block w-7 h-7 rounded-full ring-2 ring-edge" />
            )}
            {/* Visible at every width: the guidelines want the creator to see
                which account the post goes to. It was hidden on phones. Until
                TikTok answers, a placeholder of about the same width. */}
            {creator
              ? <span className="min-w-0 max-w-20 sm:max-w-32 truncate text-xs text-ink-muted">{creator.account_name}</span>
              : <span className="h-3 w-20 rounded-full bg-panel animate-pulse" aria-label="Checking your TikTok account" />}
            {creator?.connected && <button
              onClick={() => {
                // Only the account shown here. This used to disconnect every
                // TikTok the person had, client workspaces included.
                if (!window.confirm(`Disconnect ${creator.account_name ?? 'this TikTok account'} from SocialMate? You can reconnect it any time. A different SocialMate account can't use it for ${COOLING_DAYS} days.`)) return
                fetch('/api/accounts/disconnect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accountId: creator.account_id }) })
                  .then(r => {
                    if (!r.ok) throw new Error(String(r.status))
                    const left = (creator.accounts ?? []).filter(a => a.id !== creator.account_id)
                    if (left.length > 0) showAccount(left[0], left)
                    else setCreator({ connected: false })
                  })
                  .catch(() => window.alert('Could not disconnect. Please try again.'))
              }}
              className="hidden sm:inline text-xs text-ink-faint hover:text-ink-muted transition-colors"
            >
              Disconnect
            </button>}
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">

          {/* ── LEFT: Video editor ── */}
          <div className="flex flex-col flex-1 min-w-0 border-r border-edge/80">

            {saveError && <p role="alert" className="border-b border-edge/80 px-4 py-2 text-xs text-red-400">{saveError}</p>}

            {activeSlot && videoUrl && (
              <div className="flex items-center justify-between gap-3 border-b border-edge/80 bg-[#fe2c55]/10 px-4 py-2 text-xs text-ink-high">
                <span className="min-w-0 truncate">
                  This video fills your planned TikTok{activeSlot.missed ? '' : ` for ${formatSlotTime(activeSlot.scheduled_at)}`}.
                </span>
                <button
                  onClick={() => setActiveSlot(null)}
                  className="shrink-0 min-h-[32px] font-semibold text-ink-muted hover:text-ink-high underline underline-offset-4"
                >
                  Not this one
                </button>
              </div>
            )}

            {/* Canvas / upload zone. With a video in, it is only as tall as the
                video from md up: this column is as tall as the post form beside
                it (about 1,700 px), and centering in that put a video 250 px
                down on a laptop, with its trim bar off the screen (Dec 22, 2026). */}
            <div className={`flex-1 flex items-center justify-center bg-black/50 p-4 md:p-6${videoUrl ? ' md:flex-none' : ''}`}>
              {!videoUrl ? (
                plannerOpen ? (
                <SlotPlanner
                  workspaceId={accountWs}
                  onCancel={() => setPlannerOpen(false)}
                  onSaved={slot => {
                    setPlannerOpen(false)
                    setJustSavedSlot(slot.id)
                    setSlots(prev => [...prev, slot].sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at)))
                  }}
                />
                ) : composerOpen ? (
                <PhotoComposer
                  onCancel={() => setComposerOpen(false)}
                  // A composed video is handed to the same handler an uploaded
                  // one goes through, so it gets the same validation and the
                  // whole editor works on it without knowing where it came from.
                  onComposed={file => { setComposerOpen(false); handleFile(file) }}
                />
                ) : (
                <div
                  onDragOver={e => { e.preventDefault(); setDragOver(true) }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={openPicker}
                  className="relative w-full h-full min-h-[60vh] flex items-center justify-center cursor-pointer group"
                >
                  {/* Ambient field. The stage used to be an unbroken black
                      rectangle with a small dashed box floating in it, which is
                      what made a working tool read as an unfinished one. */}
                  <div className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div className={`absolute left-1/2 top-1/2 h-[46rem] w-[46rem] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px] transition-opacity duration-500 ${dragOver ? 'opacity-40' : 'opacity-20'}`}
                         style={{ background: 'radial-gradient(circle, #fe2c55 0%, transparent 62%)' }} />
                    <div className="absolute left-[38%] top-[58%] h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px] opacity-15"
                         style={{ background: 'radial-gradient(circle, #25f4ee 0%, transparent 65%)' }} />
                  </div>

                  <div className="relative flex flex-col items-center gap-7 px-6">
                    {/* The shape of the thing they are making. Not on a phone: it pushed the choices off the screen. */}
                    <div className={`relative hidden aspect-[9/16] w-40 rounded-[26px] md:block border transition-all duration-300 ${
                      dragOver
                        ? 'border-[#fe2c55] scale-[1.04] shadow-[0_0_60px_-12px_rgba(254,44,85,0.65)]'
                        : 'border-edge-lit/70 group-hover:border-[#fe2c55]/60 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)]'
                    }`}>
                      <div className="absolute inset-[7px] rounded-[20px] bg-gradient-to-b from-panel to-void" />
                      <div className="absolute left-1/2 top-2.5 h-1 w-10 -translate-x-1/2 rounded-full bg-edge-lit/80" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className={`font-mono text-[10px] uppercase tracking-[0.2em] transition-colors ${dragOver ? 'text-[#fe2c55]' : 'text-ink-faint'}`}>
                          9:16
                        </span>
                      </div>
                    </div>

                    <div className="text-center">
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#fe2c55] mb-2">
                        Video Studio
                      </p>
                      <h2 className="text-2xl md:text-[28px] font-extrabold tracking-tight text-ink-high leading-tight">
                        {/* Nobody drags a file on a phone: touch screens are
                            asked to choose one instead. */}
                        {dragOver ? 'Let go' : (
                          <>
                            <span className="[@media(pointer:coarse)]:hidden">Drop a video to start</span>
                            <span className="hidden [@media(pointer:coarse)]:inline">Choose a video to start</span>
                          </>
                        )}
                      </h2>
                      <p className="mt-2 text-sm text-ink-muted max-w-sm">
                        Trim it on a real timeline, pick the frame people see first, and publish
                        straight to TikTok without leaving the tab.
                      </p>
                    </div>

                    {clipWaiting && (
                      <div onClick={e => e.stopPropagation()} className="flex max-w-sm flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl border border-edge bg-panel px-4 py-3 text-sm text-ink-body">
                        <span>{clipsLeft > 0 ? `Your ${clipsLeft + 1} clips are here.` : 'The clip you made is here.'}</span>
                        <button onClick={() => takeClip(clipWaiting)} className="min-h-[44px] font-bold text-[#fe2c55]">{clipsLeft > 0 ? 'Start with the first' : 'Use it'}</button>
                        <button onClick={() => { setClipWaiting(null); setClipsLeft(0); void clearHandoff(true) }} className="min-h-[44px] text-ink-muted hover:text-ink-high">Discard</button>
                      </div>
                    )}

                    <div className="flex flex-col items-center gap-3">
                      <button className="min-h-[48px] bg-[#fe2c55] text-white font-bold px-6 py-3 rounded-2xl text-sm hover:brightness-110 transition-all shadow-[0_10px_30px_-8px_rgba(254,44,85,0.7)]">
                        <span className="[@media(pointer:coarse)]:hidden">Browse files</span>
                        <span className="hidden [@media(pointer:coarse)]:inline">Choose a video</span>
                      </button>
                    </div>

                    {/* Of 36 people who opened Studio in December 2026, 18 never added a video
                        and 12 of them never tried. These were four small gray links. */}
                    <div className="w-full max-w-md" onClick={e => e.stopPropagation()}>
                      <p className="mb-2 text-center text-sm font-semibold text-ink-high">No video? Start with what you have</p>
                      <div className="grid grid-cols-1 gap-2 text-left min-[360px]:grid-cols-2">
                        <Link href="/clips?tab=words" onClick={() => noVideo('words')} className={noVideoCard}>
                          <Type size={18} className="text-[#fe2c55]" aria-hidden="true" />
                          <span className="font-bold text-ink-high">A few words</span>
                          <span className="text-xs text-ink-muted">Type a line and it becomes a video with music</span>
                        </Link>
                        <button type="button" onClick={() => { noVideo('photos'); setComposerOpen(true) }} className={noVideoCard}>
                          <ImageIcon size={18} className="text-[#fe2c55]" aria-hidden="true" />
                          <span className="font-bold text-ink-high">Your photos</span>
                          <span className="text-xs text-ink-muted">Turn pictures into a slideshow video</span>
                        </button>
                        <Link href="/clips" onClick={() => noVideo('clips')} className={noVideoCard}>
                          <Scissors size={18} className="text-[#fe2c55]" aria-hidden="true" />
                          <span className="font-bold text-ink-high">A long recording</span>
                          <span className="text-xs text-ink-muted">Find the best clips in a stream or podcast</span>
                        </Link>
                        <button type="button" onClick={() => { noVideo('plan'); setPlannerOpen(true) }} className={noVideoCard}>
                          <CalendarDays size={18} className="text-[#fe2c55]" aria-hidden="true" />
                          <span className="font-bold text-ink-high">Just an idea</span>
                          <span className="text-xs text-ink-muted">Save the caption and time, add the video later</span>
                        </button>
                      </div>
                    </div>

                    <SlotList slots={slots} justSaved={justSavedSlot} onAddVideo={addVideoToSlot} onDelete={deleteSlot} />

                    {/* What this does, said before they commit a 500 MB upload. */}
                    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 max-w-md">
                      {['Frame-accurate trim', 'Cover frame picker', 'Safe-area guides', 'Direct publish'].map(f => (
                        <span key={f} className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
                          <span className="h-1 w-1 rounded-full bg-jade" />{f}
                        </span>
                      ))}
                    </div>

                    <p className="font-mono text-[10px] tracking-[0.12em] text-ink-faint">
                      MP4 or MOV &middot; max 500 MB &middot; 3 sec to 10 min
                    </p>

                    {fileError && (
                      <p className="text-xs text-alert text-center max-w-sm">{fileError}</p>
                    )}
                  </div>

                  <input
                    ref={bindFileInput}
                    type="file"
                    accept=".mp4,.mov,video/mp4,video/quicktime"
                    className="hidden"
                    onClick={stopInputClick}
                    onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
                  />
                </div>
                )
              ) : (
                <div className="relative" style={{ height: '65vh' }}>
                  {/* 9:16 phone frame */}
                  <div
                    className="relative overflow-hidden rounded-[28px] border border-edge-lit/60 shadow-2xl shadow-black/60 ring-1 ring-white/5"
                    style={{
                      width:  'calc(65vh * 9 / 16)',
                      height: '65vh',
                    }}
                  >
                    {/* The canvas below is the preview, and it was only drawn while
                        playing, so a new video sat black until play was pressed
                        and a cover or arrow-key seek while paused showed nothing.
                        Draw on the first decoded frame and after every seek. */}
                    <video
                      ref={videoRef}
                      src={videoUrl}
                      className="absolute inset-0 opacity-0 pointer-events-none"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onTimeUpdate={handleTimeUpdate}
                      onLoadedMetadata={handleVideoLoaded}
                      onLoadedData={() => drawFrame()}
                      onSeeked={() => drawFrame()}
                      preload="auto"
                      playsInline
                      muted={false}
                    />
                    <canvas
                      ref={canvasRef}
                      width={CANVAS_W}
                      height={CANVAS_H}
                      className="w-full h-full"
                    />
                    {/* Play overlay */}
                    <button
                      onClick={togglePlay}
                      className="absolute inset-0 flex items-center justify-center group"
                    >
                      <div className="w-14 h-14 rounded-full bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm border border-white/10">
                        {isPlaying ? <Pause className="w-6 h-6 text-white" fill="currentColor" strokeWidth={0} /> : <Play className="w-6 h-6 text-white" fill="currentColor" strokeWidth={0} />}
                      </div>
                    </button>
                    {/* The canvas draws the text and pictures themselves, so the
                        preview is the finished frame. These are only handles. */}
                    <OverlayHandles images={images} onChange={setImages} selected={selectedImage} onSelect={setSelectedImage} time={currentTime} />
                    <SafeAreaOverlay show={showSafeArea} />

                    {/* Active filter badge */}
                    {activeFilter !== 'None' && (
                      <div className="absolute top-3 left-3 px-2 py-0.5 bg-black/60 backdrop-blur-sm border border-white/10 rounded-full text-xs text-white font-semibold">
                        {activeFilter}
                      </div>
                    )}
                  </div>

                  {/* Change video button */}
                  <div className="absolute top-2 right-2 flex items-center gap-1.5">
                    <button
                      onClick={() => setShowSafeArea(v => !v)}
                      title="Show where TikTok's own buttons and caption cover your video"
                      className={`font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded-xl border backdrop-blur-sm transition-colors ${
                        showSafeArea
                          ? 'bg-[#fe2c55]/20 border-[#fe2c55]/50 text-[#fe2c55]'
                          : 'bg-void/80 border-edge text-ink-muted hover:text-ink-high'
                      }`}
                    >
                      Guides
                    </button>
                    <button
                      onClick={openPicker}
                      className="font-mono text-[10px] uppercase tracking-[0.14em] bg-void/80 text-ink-muted px-2.5 py-1.5 rounded-xl hover:text-ink-high border border-edge transition-colors backdrop-blur-sm"
                    >
                      Change
                    </button>
                  </div>
                  <input
                    ref={bindFileInput}
                    type="file"
                    accept=".mp4,.mov,video/mp4,video/quicktime"
                    className="hidden"
                    onClick={stopInputClick}
                    onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
                  />
                </div>
              )}
            </div>

            {/* Timeline */}
            {videoUrl && (
              <div className="px-4 md:px-6 py-4 border-t border-edge space-y-3 bg-panel/60">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs tabular-nums text-ink-high">{formatTime(currentTime)}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setTrimStart(Math.min(currentTime, trimEnd - MIN_DURATION_S))}
                      title="Set clip start to the playhead (I)"
                      className="font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded-lg border border-edge text-ink-muted hover:text-ink-high hover:border-edge-lit transition-colors"
                    >
                      Set in
                    </button>
                    <button
                      onClick={() => setTrimEnd(Math.max(currentTime, trimStart + MIN_DURATION_S))}
                      title="Set clip end to the playhead (O)"
                      className="font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1.5 rounded-lg border border-edge text-ink-muted hover:text-ink-high hover:border-edge-lit transition-colors"
                    >
                      Set out
                    </button>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-ink-faint">{formatTime(videoDuration)}</span>
                </div>

                <FilmstripTimeline
                  videoUrl={videoUrl}
                  duration={videoDuration}
                  currentTime={currentTime}
                  trimStart={trimStart}
                  trimEnd={trimEnd}
                  minDuration={MIN_DURATION_S}
                  onSeek={seekTo}
                  onTrimChange={(a, b) => { setTrimStart(a); setTrimEnd(b) }}
                  onFramesReady={handleFramesReady}
                />

                <p className="hidden font-mono text-[10px] tracking-[0.1em] text-ink-faint text-center md:block">
                  space play &middot; &larr; &rarr; step &middot; shift+&larr;&rarr; second &middot; I / O trim to playhead
                </p>
              </div>
            )}

            {/* Tool tabs */}
            {videoUrl && (
              <div id="studio-tools" className="border-t border-edge/80 scroll-mt-16">

                {/* Tab bar — pill style */}
                <div className="flex gap-1 p-2 bg-panel/60">
                  {(['filters', 'captions', 'images', 'audio', 'post'] as const).map(tab => {
                    const icons: Record<string, LucideIcon> = {
                      filters:  Palette,
                      captions: MessageCircle,
                      images:   ImageIcon,
                      audio:    Mic,
                      post:     Smartphone,
                    }
                    const TabIcon = icons[tab]
                    const labels: Record<string, string> = {
                      filters:  'Look',
                      captions: 'Text',
                      images:   'Images',
                      audio:    'Voice',
                      post:     'Post',
                    }
                    const isActive = toolTab === tab
                    return (
                      <button
                        key={tab}
                        onClick={() => setToolTab(tab)}
                        className={`flex-1 min-w-0 min-h-[48px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 py-1.5 px-1 sm:px-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all ${
                          // On wide screens the panel on the right is the post
                          // form; a second copy here read as two captions.
                          tab === 'post' ? 'lg:hidden ' : ''
                        }${
                          isActive
                            ? 'bg-[#fe2c55] text-white shadow-sm shadow-[#fe2c55]/30'
                            : tab === 'post'
                            ? 'text-[#fe2c55] hover:bg-[#fe2c55]/10'
                            : 'text-ink-muted hover:text-ink-body hover:bg-raised/50'
                        }`}
                      >
                        <TabIcon size={14} strokeWidth={2} />
                        {/* Named at every width. On phones these were bare icons,
                            and the only way to post was the one that looked like
                            a phone. */}
                        <span>{labels[tab]}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Tab content. The tools scroll in a short box; the post form
                    gets the full page, because inside the box its Post button
                    sat at the bottom of a scroller within a scrolling page. */}
                <div className={`p-4 ${toolTab === 'filters' || toolTab === 'captions' ? 'max-h-80 overflow-y-auto' : ''}`}>

                  {/* Filters tab */}
                  {toolTab === 'filters' && (
                    <div className="space-y-4">
                    {wide && (
                      <div className="rounded-xl border border-edge/60 bg-panel/50 p-3">
                        <p className="text-xs font-bold text-ink-high">Your video isn&apos;t tall. How should it fill the phone?</p>
                        <div className="mt-2.5 grid grid-cols-3 gap-2">
                          {([
                            ['original', 'As it is', 'Black bars'],
                            ['blur', 'Blurred', 'Soft backdrop'],
                            ['fill', 'Fill', 'Cuts the sides'],
                          ] as const).map(([id, name, note]) => (
                            <button
                              key={id}
                              onClick={() => setFraming(id)}
                              aria-pressed={framing === id}
                              className={`min-h-[48px] rounded-xl border px-1.5 py-2 text-xs font-semibold transition-colors ${
                                framing === id ? 'border-[#fe2c55] bg-[#fe2c55] text-white' : 'border-edge/50 bg-panel text-ink-body hover:border-edge-lit'
                              }`}
                            >
                              {name}<span className={`block text-[10px] font-normal ${framing === id ? 'text-white/80' : 'text-ink-faint'}`}>{note}</span>
                            </button>
                          ))}
                        </div>
                        {framing === 'fill' && (
                          <label className="mt-3 flex items-center gap-3 text-[11px] text-ink-muted">Left
                            <input type="range" min={0} max={100} value={Math.round(focusX * 100)} onChange={e => setFocusX(Number(e.target.value) / 100)} aria-label="Which part of the video stays" className="min-w-0 flex-1 accent-[#fe2c55]" />
                            Right
                          </label>
                        )}
                      </div>
                    )}
                    {!canvasFilters && (activeFilter !== 'None' || !adjustDefault) && (
                      <p role="status" className="text-xs text-amber">This browser can&apos;t put a filter or color change into the finished video. Chrome, Edge and Firefox can.</p>
                    )}
                    <div className="grid grid-cols-4 sm:grid-cols-4 gap-2">
                      {Object.keys(FILTERS).map(f => {
                        const isActive = activeFilter === f
                        return (
                          <button
                            key={f}
                            onClick={() => setActiveFilter(f)}
                            className={`relative flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl text-xs font-semibold border transition-all ${
                              isActive
                                ? 'bg-[#fe2c55] border-[#fe2c55] text-white shadow-sm shadow-[#fe2c55]/25'
                                : 'bg-panel border-edge/50 text-ink-muted hover:border-edge-lit hover:text-ink-high hover:bg-raised'
                            }`}
                          >
                            {f === 'None' && <span className="text-base">⊘</span>}
                            {f === 'B&W' && <span className="text-base">◑</span>}
                            {!['None', 'B&W'].includes(f) && (
                              <span
                                className="w-5 h-5 rounded-full border border-white/10"
                                style={{
                                  background: f === 'Amber' ? '#f59e0b'
                                    : f === 'Light Blue' ? '#38bdf8'
                                    : f === 'Dark Contrast' ? '#1e1e1e'
                                    : f === 'Warm' ? '#f97316'
                                    : f === 'Cool' ? '#60a5fa'
                                    : f === 'Cinematic' ? '#6366f1'
                                    : '#9ca3af',
                                }}
                              />
                            )}
                            <span className="leading-tight text-center">{f}</span>
                            {isActive && (
                              <Check className="absolute top-1 right-1" size={9} strokeWidth={3} />
                            )}
                          </button>
                        )
                      })}
                    </div>

                    {/* Real colour control. The presets stay, but a look can now
                        be dialled in on top of one instead of being whatever the
                        preset decided. Every value here is baked into the export,
                        not just the preview. */}
                    <div className="rounded-xl border border-edge/60 bg-panel/50 p-3">
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">Adjust</span>
                        {!adjustDefault && (
                          <button
                            onClick={() => setAdjust({ brightness: 100, contrast: 100, saturation: 100, warmth: 0 })}
                            className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted hover:text-ink-high transition-colors"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <div className="space-y-2.5">
                        {([
                          ['brightness', 'Brightness', 50, 150],
                          ['contrast',   'Contrast',   50, 150],
                          ['saturation', 'Saturation',  0, 200],
                          ['warmth',     'Warmth',    -60,  60],
                        ] as const).map(([key, label, min, max]) => (
                          <div key={key} className="flex items-center gap-3">
                            <label htmlFor={`adj-${key}`} className="w-20 shrink-0 text-[11px] text-ink-muted">{label}</label>
                            <input
                              id={`adj-${key}`}
                              type="range"
                              min={min}
                              max={max}
                              value={adjust[key]}
                              onChange={e => setAdjust(a => ({ ...a, [key]: Number(e.target.value) }))}
                              className="flex-1 accent-[#fe2c55]"
                            />
                            <span className="w-9 shrink-0 text-right font-mono text-[10px] tabular-nums text-ink-faint">
                              {adjust[key]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    </div>
                  )}

                  {/* Captions tab */}
                  {toolTab === 'captions' && (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-bold text-ink-muted uppercase tracking-wider block mb-1.5">
                          Overlay Text
                        </label>
                        <textarea
                          value={captionOverlay}
                          onChange={e => setCaptionOverlay(e.target.value)}
                          placeholder="Text shown on your video…"
                          rows={2}
                          className="w-full bg-panel border border-edge/60 rounded-xl px-3 py-2 text-sm text-white placeholder:text-ink-faint resize-none focus:border-[#fe2c55] outline-none transition-colors"
                        />
                        <p className="text-[10px] text-ink-faint mt-1">
                          Part of the finished video. The post&apos;s own caption is in the Post tab.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="text-xs text-ink-muted">Position:</span>
                        {(['top', 'center', 'bottom'] as const).map(pos => (
                          <button
                            key={pos}
                            onClick={() => setCaptionPosition(pos)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all capitalize ${
                              captionPosition === pos
                                ? 'bg-[#fe2c55] border-[#fe2c55] text-white'
                                : 'bg-raised border-edge/50 text-ink-body hover:border-edge-lit'
                            }`}
                          >
                            {pos}
                          </button>
                        ))}
                        <span className="text-xs text-ink-muted ml-1">Color:</span>
                        {CAPTION_COLORS.map(c => (
                          <button
                            key={c}
                            onClick={() => setCaptionColor(c)}
                            className={`w-7 h-7 rounded-full border-2 transition-all ${
                              captionColor === c ? 'border-white scale-110 shadow-sm' : 'border-edge-lit hover:border-edge-lit'
                            }`}
                            style={{ background: c }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="text-xs text-ink-muted shrink-0">Size: {captionFontSize}px</label>
                        <input
                          type="range" min={20} max={56} step={2}
                          value={captionFontSize}
                          onChange={e => setCaptionFontSize(parseInt(e.target.value))}
                          className="flex-1 accent-[#fe2c55]"
                        />
                        <label className="flex items-center gap-1.5 text-xs text-ink-muted cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={captionBg}
                            onChange={e => setCaptionBg(e.target.checked)}
                            className="accent-[#fe2c55] rounded"
                          />
                          BG
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Pictures tab */}
                  {toolTab === 'images' && (
                    <ImagesPanel images={images} onChange={setImages} selected={selectedImage} onSelect={setSelectedImage}
                      now={playhead} duration={videoDuration} where="studio" />
                  )}

                  {/* Voice tab */}
                  {toolTab === 'audio' && (
                    <div className="space-y-5">
                      <VoicePanel voices={voices} onChange={setVoices} duck={duck} onDuck={setDuck}
                        now={playhead} roll={rollForVoice} cut={cutForVoice} maxSeconds={takeRoom} where="studio" />

                      <label className="block border-t border-edge/60 pt-4">
                        <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-ink-muted">The video&apos;s own sound</span>
                        <span className="flex items-center gap-3">
                          <VolumeX size={15} strokeWidth={2} className="shrink-0" />
                          <input
                            type="range" min={0} max={100}
                            value={volume}
                            onChange={e => setVolume(parseInt(e.target.value))}
                            className="min-w-0 flex-1 accent-[#fe2c55]"
                          />
                          <Volume2 size={15} strokeWidth={2} className="shrink-0" />
                          <span className="w-9 text-right font-mono text-xs text-ink-muted">{volume}%</span>
                        </span>
                      </label>

                      <p className="text-xs leading-relaxed text-ink-muted">
                        Want a song from TikTok&apos;s library? TikTok only lets you add those in its own app: use &quot;Send to TikTok drafts&quot; and pick the sound there.
                      </p>
                    </div>
                  )}

                  {/* Post tab: the full form below the lg breakpoint, where the
                      right-hand panel is hidden. If the tab was picked on a
                      narrow window that then widened, point at the panel. */}
                  {toolTab === 'post' && (
                    <>
                      <div className="lg:hidden">
                        <PostSettingsPanel {...postPanelProps} />
                      </div>
                      <p className="hidden lg:block text-xs text-ink-muted text-center py-6">
                        Caption, hashtags and posting are in the panel on the right.
                      </p>
                    </>
                  )}

                </div>
              </div>
            )}

            {/* Cover frame. TikTok takes a timestamp for the thumbnail and
                we were always sending 0, so every video was represented in
                the feed by its literal first frame — usually black. */}
            {videoUrl && frames.length > 0 && (
              <div className={`px-4 md:px-6 py-4 border-t border-edge ${toolTab === 'post' ? 'hidden lg:block' : ''}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                    Cover frame
                  </span>
                  {coverTime !== null && (
                    <button
                      onClick={() => { setCoverTime(null); setCoverAuto(false) }}
                      className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted hover:text-ink-high transition-colors"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {(() => {
                    const inClip = frames.filter(f => f.time >= trimStart && f.time <= trimEnd)
                    const choices = inClip.length > 0 ? inClip : frames
                    return choices.map(f => {
                      const active = coverTime !== null && Math.abs(coverTime - f.time) < 0.01
                      return (
                        <button
                          key={f.time}
                          onClick={() => { setCoverTime(f.time); setCoverAuto(false); seekTo(f.time) }}
                          title={`Use the frame at ${formatTime(f.time)}`}
                          className={`shrink-0 rounded-md overflow-hidden border-2 transition-all ${
                            active ? 'border-amber scale-105' : 'border-transparent hover:border-edge-lit opacity-70 hover:opacity-100'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={f.url} alt="" className="h-14 w-8 object-cover" draggable={false} />
                        </button>
                      )
                    })
                  })()}
                </div>
                <p className="mt-1.5 font-mono text-[10px] tracking-[0.1em] text-ink-faint">
                  {coverTime === null
                    ? 'Using the first frame. Pick one that is not black.'
                    : coverAuto
                      ? `Your first frame is black, so the cover starts at ${formatTime(coverTime)}. Pick another any time.`
                      : `Cover set to ${formatTime(coverTime)}`}
                </p>
              </div>
            )}
          </div>

          {/* ── RIGHT: Post settings panel (desktop only) ── */}
          <div className="w-80 xl:w-96 flex-col bg-void overflow-y-auto hidden lg:flex border-l border-edge/40">
            {/* Before a video exists this panel was a live-looking form for a
                post that cannot be made yet, sitting above a large empty
                column. Held back until there is something to describe. */}
            {videoUrl ? (
              <div className="flex-1 p-5">
                <PostSettingsPanel {...postPanelProps} />
              </div>
            ) : (
              <div className="flex-1 p-5 flex flex-col justify-center items-center text-center gap-5">
                <div className="w-full max-w-[15rem] space-y-2.5" aria-hidden="true">
                  {[100, 72, 88].map((w, i) => (
                    <div key={i} className="h-2 rounded-full bg-panel" style={{ width: `${w}%` }} />
                  ))}
                  <div className="h-16 rounded-xl border border-edge bg-panel/60" />
                  <div className="flex gap-2 pt-1">
                    <div className="h-7 flex-1 rounded-lg border border-edge bg-panel/60" />
                    <div className="h-7 flex-1 rounded-lg border border-edge bg-panel/60" />
                    <div className="h-7 flex-1 rounded-lg border border-edge bg-panel/60" />
                  </div>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
                    Caption, hashtags, privacy
                  </p>
                  <p className="mt-1.5 text-xs text-ink-muted max-w-[15rem]">
                    Everything about the post opens up once a video is loaded.
                  </p>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* The floating feedback button would sit on the trim strip and on Post. */}
        {videoUrl && <FeedbackLink />}

        {/* Phones and tablets: the next step, always in reach. Between Oct 5
            and Nov 18, 2026 half the phone users who added a video never
            pressed Post: it lived in an unlabeled tab, inside a small scroll
            box, below the editor. */}
        {videoUrl && toolTab !== 'post' && (
          <>
            <div className="h-24 lg:hidden" aria-hidden="true" />
            {!typing && !isWorking && (
              <div className="lg:hidden fixed inset-x-0 bottom-0 md:left-56 z-30 border-t border-edge bg-void/95 backdrop-blur px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                <button
                  onClick={openPostTab}
                  className="w-full min-h-[48px] rounded-2xl bg-[#fe2c55] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#fe2c55]/20 hover:opacity-90 transition-opacity"
                >
                  Next: caption and post <ArrowRight size={16} strokeWidth={2.5} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
