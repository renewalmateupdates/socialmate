/**
 * The AI Video Editor add-on (Dec 10, 2026). Joshua: an add-on, priced so
 * "someone can abuse it and i still profit from it".
 *
 * - Pro and Agency include 10 AI edits a month (PLAN_VIDEO_EDITS, Dec 23). They
 *   refill on the 1st, UTC, and are used before anything bought.
 * - $5 a month adds 40 AI edits a month, on any plan.
 * - A top-up adds 20 more for $1.99, one-time; top-ups stack and never expire.
 * - An "edit" is one analysis: Gemini watches the video and suggests the cuts,
 *   the captions and a post caption. Changing the suggestions and exporting
 *   run in the creator's browser and cost nothing, so they are not counted.
 *
 * Cost (Dec 2026, Gemini Flash): a 3-minute video is about 50,000 input
 * tokens, a few cents. 40 full-length edits stay under about $2, so the
 * heaviest subscriber still leaves margin after Stripe's fee.
 *
 * Stripe is the record of who paid. The subscription and each top-up carry
 * metadata (type and user_id), and the server asks Stripe (Search) rather
 * than keeping a copy, so there is no second table to drift from it.
 * Each analysis writes a usage_events row (VIDEO_EDIT_EVENT) saying whether it
 * used the month's edits or a top-up's.
 *
 * Checkout builds both prices from the constants here (Stripe price_data),
 * so every page that names a price reads this file.
 */

export const VIDEO_EDIT_PLAN = { editsPerMonth: 40, priceCents: 500 } as const
export const VIDEO_EDIT_PACK = { edits: 20, priceCents: 199 } as const

export const VIDEO_EDIT_PRICE = `$${(VIDEO_EDIT_PLAN.priceCents / 100).toFixed(0)}`
export const VIDEO_EDIT_PACK_PRICE = `$${(VIDEO_EDIT_PACK.priceCents / 100).toFixed(2)}`

/** Stripe metadata `type` on the add-on's subscription and on a top-up's payment. */
export const VIDEO_EDIT_SUB_TYPE = 'video_editor'
export const VIDEO_EDIT_PACK_TYPE = 'video_edit_pack'

export const VIDEO_EDIT_EVENT = 'video_edit'

/** Longest video Gemini is asked about, in seconds, and the upload cap (the media library's). */
export const VIDEO_EDIT_MAX_SECONDS = 180
export const VIDEO_EDIT_MAX_BYTES = 50 * 1024 * 1024
export const VIDEO_EDIT_TYPES = ['video/mp4', 'video/quicktime']

/** 'plan' came with Pro or Agency, 'month' is the $5 add-on, 'pack' is a top-up. */
export type EditSource = 'plan' | 'month' | 'pack'

export type EditAllowance = {
  /** Whether one more analysis may run, and what it uses. */
  allowed:   boolean
  source:    EditSource | null
  planLeft:  number
  monthLeft: number
  packLeft:  number
}

/**
 * Where one more analysis comes from: the plan's edits first, then the add-on's
 * (both start over each month), then top-ups, which keep.
 */
export function editAllowance(has: {
  planEdits: number; planUsed: number; subscribed: boolean; monthUsed: number; packsBought: number; packUsed: number
}): EditAllowance {
  const left = (total: number, used: number) => Math.max(0, total - Math.max(0, used))
  const planLeft  = left(has.planEdits, has.planUsed)
  const monthLeft = has.subscribed ? left(VIDEO_EDIT_PLAN.editsPerMonth, has.monthUsed) : 0
  const packLeft  = left(has.packsBought * VIDEO_EDIT_PACK.edits, has.packUsed)
  const source: EditSource | null = planLeft > 0 ? 'plan' : monthLeft > 0 ? 'month' : packLeft > 0 ? 'pack' : null
  return { allowed: source !== null, source, planLeft, monthLeft, packLeft }
}

/** The plan's edits run from the 1st of the month to the next 1st, UTC. */
export function planEditMonth(now: Date = new Date()): { start: Date; end: Date } {
  const y = now.getUTCFullYear(), m = now.getUTCMonth()
  return { start: new Date(Date.UTC(y, m, 1)), end: new Date(Date.UTC(y, m + 1, 1)) }
}

/** "Jan 1", the day edits refill. The plan's day is a UTC date, so it is read as one. */
export function refillDay(iso: string, utc = false): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(utc && { timeZone: 'UTC' }) })
}

export type Segment = { start: number; end: number; reason?: string }
export type Caption = { start: number; end: number; text: string }

export type EditPlan = {
  /** The parts to keep, in order, never overlapping. */
  keep:     Segment[]
  /** The parts Gemini suggests cutting, with why. Shown so the creator can bring one back. */
  cuts:     Segment[]
  captions: Caption[]
  hook:     string
  caption:  string
}

/** Shortest piece worth keeping or cutting, in seconds. */
export const MIN_PIECE_S = 0.3

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/** Pieces clamped to the video, sorted, with overlaps merged and slivers dropped. */
export function cleanSegments(raw: unknown, duration: number, withReason = false): Segment[] {
  if (!Array.isArray(raw) || !(duration > 0)) return []
  const pieces: Segment[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    const a = num(r.start), b = num(r.end)
    if (a === null || b === null) continue
    const start = Math.max(0, Math.min(a, b, duration))
    const end   = Math.min(duration, Math.max(a, b, 0))
    if (end - start < MIN_PIECE_S) continue
    const reason = withReason ? text(r.reason, 80) : ''
    pieces.push(reason ? { start, end, reason } : { start, end })
  }
  pieces.sort((x, y) => x.start - y.start)
  const merged: Segment[] = []
  for (const p of pieces) {
    const last = merged[merged.length - 1]
    if (last && p.start <= last.end) { last.end = Math.max(last.end, p.end); continue }
    merged.push({ ...p })
  }
  return merged
}

/** The rest of the video once `cuts` are taken out. */
export function keepFromCuts(cuts: Segment[], duration: number): Segment[] {
  const keep: Segment[] = []
  let at = 0
  for (const c of cuts) {
    if (c.start - at >= MIN_PIECE_S) keep.push({ start: at, end: c.start })
    at = Math.max(at, c.end)
  }
  if (duration - at >= MIN_PIECE_S) keep.push({ start: at, end: duration })
  return keep
}

/**
 * Gemini's answer, made safe to use. It is asked for JSON, but a model can
 * return times past the end, overlaps, a cut of the whole video, or prose, so
 * nothing in it is trusted: anything that does not hold up is dropped, and
 * a plan that would keep nothing keeps the whole video.
 */
export function parseEditPlan(raw: unknown, duration: number): EditPlan {
  let obj: Record<string, unknown> = {}
  if (typeof raw === 'string') {
    const body = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim()
    try { const v = JSON.parse(body); if (v && typeof v === 'object') obj = v } catch { /* left empty */ }
  } else if (raw && typeof raw === 'object') {
    obj = raw as Record<string, unknown>
  }

  let cuts = cleanSegments(obj.cuts, duration, true)
  let keep = keepFromCuts(cuts, duration)
  if (keep.length === 0) { cuts = []; keep = duration > 0 ? [{ start: 0, end: duration }] : [] }

  const captions: Caption[] = []
  if (Array.isArray(obj.captions)) {
    for (const item of obj.captions) {
      if (!item || typeof item !== 'object') continue
      const r = item as Record<string, unknown>
      const t = text(r.text, 120)
      const [seg] = cleanSegments([r], duration)
      if (t && seg) captions.push({ start: seg.start, end: seg.end, text: t })
    }
    captions.sort((a, b) => a.start - b.start)
  }

  return { keep, cuts, captions: captions.slice(0, 300), hook: text(obj.hook, 150), caption: text(obj.caption, 2000) }
}

/** Length of the finished video. */
export function keptDuration(keep: Segment[]): number {
  return keep.reduce((s, k) => s + (k.end - k.start), 0)
}

/** Where to be in the source video at `t` seconds into the finished one, or null past the end. */
export function sourceTimeAt(keep: Segment[], t: number): number | null {
  let left = t
  for (const k of keep) {
    const len = k.end - k.start
    if (left < len) return k.start + left
    left -= len
  }
  return null
}

/** The caption showing at a moment of the source video. */
export function captionAt(captions: Caption[], sourceTime: number): string {
  return captions.find(c => sourceTime >= c.start && sourceTime < c.end)?.text ?? ''
}

/** What Gemini is asked. The schema is checked again by parseEditPlan. */
export function editPrompt(duration: number): string {
  return [
    `You are a short-form video editor. The video is ${duration.toFixed(1)} seconds long.`,
    'Suggest cuts that make it tighter and more watchable: dead air, long pauses, false starts, repeated takes, filler ("um", "so yeah"), a slow intro, and an outro that trails off.',
    'Keep every line that carries meaning. Never cut the middle of a sentence. If the video is already tight, return few or no cuts.',
    'Then write captions for the speech as it plays, a few words each (at most 8), timed to the original video.',
    'Answer with JSON only, in this shape:',
    '{"cuts":[{"start":0.0,"end":1.8,"reason":"silent intro"}],"captions":[{"start":2.0,"end":3.4,"text":"Here is the trick"}],"hook":"one line for the first second on screen","caption":"a post caption, 1 to 3 sentences, no hashtags"}',
    'Times are seconds from the start of the original video. If nobody speaks, return an empty captions list.',
  ].join('\n')
}
