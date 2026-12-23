// When does a Twitch chat say "that was a moment"? Pure arithmetic over the
// messages an open tab hears, so it costs nothing and can be tested by replaying
// a made-up chat (scripts/test-clip-live.mjs).
//
// Every channel is judged against itself: how fast its own chat has been going
// for the last few minutes. A chat of thirty people laughing at once counts as
// much as one of thirty thousand.

export type LiveReason = 'speed' | 'laugh' | 'hype' | 'shock' | 'clip'
export const LIVE_REASONS: Record<LiveReason, string> = {
  speed: 'Chat sped up',
  laugh: 'Chat is laughing',
  hype:  'Chat is hyped',
  shock: 'Chat is shocked',
  clip:  'People asked for a clip',
}

export const LIVE_MAX_CHANNELS = 10
export const LIVE_CLIPS_A_DAY = 100
/** No second clip of the same channel this soon: the first one covers it. */
export const LIVE_COOLDOWN_MS = 75_000
/** How long a channel is only listened to, to learn what is normal there. */
export const LIVE_WARMUP_MS = 60_000

export const SENSITIVITY = [
  { id: 'few',    name: 'Only the biggest', score: 9,   people: 6 },
  { id: 'normal', name: 'Normal',           score: 6,   people: 4 },
  { id: 'more',   name: 'More',             score: 4.2, people: 3 },
] as const
export type SensitivityId = typeof SENSITIVITY[number]['id']

const WINDOW_MS = 8_000
const MEMORY_MS = 5 * 60_000
const CLIP_CALL_MS = 20_000

const BOTS = new Set(['nightbot', 'streamelements', 'streamlabs', 'moobot', 'fossabot', 'wizebot', 'soundalerts', 'sery_bot', 'botrixoficial', 'tangiabot', 'pokemoncommunitygame', 'kofistreambot', 'own3d', 'blerp'])
const LAUGH = /\b(l+o+l+|lmf?ao+|lul+|lulw|omegalul|kekw?|icant|ha(ha)+|rofl|jaja(ja)*|kkk+|xd+)\b|😂|🤣|💀/i
const HYPE = /\b(pog\w*|poggers|hype\w*|let'?s ?go+|lfg|gg+|ez|w+|clean|insane|goat|holy|clutch|king)\b|🔥|🐐/i
const SHOCK = /\b(wtf|wth|omg|no ?way|what+|monka\w*|jesus|oh my|scared|jumpscare|gasp|wtff+)\b|😱|😳|\?{3,}/i
const CLIP = /\bclip (it|that|this)\b|\bclip+ed?\b|\bsomeone clip\b/i

export interface ChatLine { user: string; channel: string; text: string }

/** One line from Twitch's chat server; null for anything that isn't a person talking. */
export function parseChatLine(line: string): ChatLine | null {
  const m = /^(?:@\S+ )?:([a-z0-9_]+)!\S+ PRIVMSG #([a-z0-9_]+) :(.*)$/i.exec(line)
  if (!m) return null
  // "/me laughs" arrives wrapped in ACTION markers.
  return { user: m[1].toLowerCase(), channel: m[2].toLowerCase(), text: m[3].replace(/^\u0001ACTION |\u0001$/g, '') }
}

/** A channel's name from whatever someone pasted; '' when there is none. */
export function channelName(typed: string): string {
  const s = typed.trim().toLowerCase().replace(/^https?:\/\/(www\.|m\.)?twitch\.tv\//, '').replace(/^@/, '').split(/[/?#\s]/)[0]
  return /^[a-z0-9_]{3,25}$/.test(s) ? s : ''
}

type Kind = 'laugh' | 'hype' | 'shock' | null
interface Heard { at: number; user: string; kind: Kind; clip: boolean; raid: boolean }
export interface Reading {
  /** 0 is an ordinary chat, 1 is enough for a clip. */
  heat: number
  /** Messages a minute, now and usually. */
  rate: number
  usual: number
  people: number
  reasons: LiveReason[]
  learning: boolean
}

export class ChatMeter {
  private heard: Heard[] = []
  private since: number
  private lastFire = -Infinity

  constructor(now: number) { this.since = now }

  /** After a break in the connection, what is normal has to be learned again. */
  reset(now: number) { this.heard = []; this.since = now }

  hear(user: string, text: string, now: number) {
    // Commands and bots are not a reaction: "!join" from two hundred people is a raffle.
    if (BOTS.has(user) || text.startsWith('!')) return
    const kind: Kind = LAUGH.test(text) ? 'laugh' : SHOCK.test(text) ? 'shock' : HYPE.test(text) ? 'hype' : null
    this.heard.push({ at: now, user, kind, clip: CLIP.test(text), raid: /\braid\b|raid$/i.test(text) })
    if (this.heard[0].at < now - MEMORY_MS - 30_000) this.heard = this.heard.filter(h => h.at >= now - MEMORY_MS)
  }

  read(now: number, level: SensitivityId = 'normal'): Reading {
    const recent = this.heard.filter(h => h.at > now - WINDOW_MS && h.at <= now)
    // The baseline leaves out the last window and a bit, or a moment would
    // raise its own bar.
    const start = Math.max(this.since, now - MEMORY_MS), end = now - WINDOW_MS - 2_000
    const spans = Math.max(0, Math.floor((end - start) / WINDOW_MS))
    const learning = now - this.since < LIVE_WARMUP_MS
    const all = new Array<number>(spans).fill(0), reacts = new Array<number>(spans).fill(0)
    for (const h of this.heard) {
      const i = Math.floor((h.at - start) / WINDOW_MS)
      if (h.at < start || i >= spans) continue
      all[i]++; if (h.kind) reacts[i]++
    }
    // One person posting ten times is one person.
    const each = new Map<string, number>()
    const counted = recent.filter(h => { const n = (each.get(h.user) ?? 0) + 1; each.set(h.user, n); return n <= 2 })
    const kinds = { laugh: 0, hype: 0, shock: 0 }
    for (const h of counted) if (h.kind) kinds[h.kind]++
    const reacting = kinds.laugh + kinds.hype + kinds.shock

    const speed = above(counted.length, all), react = above(reacting, reacts)
    const callers = new Set(this.heard.filter(h => h.clip && h.at > now - CLIP_CALL_MS && h.at <= now).map(h => h.user)).size
    const calls = callers >= 3 ? 5 : callers === 2 ? 3 : 0
    const want = SENSITIVITY.find(s => s.id === level) ?? SENSITIVITY[1]
    // A raid fills chat without anything having happened on screen.
    const raid = counted.filter(h => h.raid).length > counted.length * 0.3
    const score = raid ? 0 : Math.max(0, speed) * 0.7 + Math.max(0, react) * 0.6 + calls
    const people = each.size

    const reasons: LiveReason[] = []
    if (calls) reasons.push('clip')
    if (reacting >= 3 && react > 1.5) reasons.push((Object.keys(kinds) as (keyof typeof kinds)[]).sort((a, b) => kinds[b] - kinds[a])[0])
    if (speed > 2 || !reasons.length) reasons.push('speed')

    return {
      heat: Math.min(2, (score / want.score) * Math.min(1, people / want.people)),
      rate: Math.round(recent.length * (60_000 / WINDOW_MS)),
      usual: Math.round(mean(all) * (60_000 / WINDOW_MS)),
      people, reasons, learning,
    }
  }

  /** True once for each moment. */
  fire(now: number, level: SensitivityId = 'normal'): Reading | null {
    if (now - this.lastFire < LIVE_COOLDOWN_MS) return null
    const r = this.read(now, level)
    if (r.learning || r.heat < 1) return null
    this.lastFire = now
    return r
  }
}

const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)

/** How far a count stands above what these windows usually hold, in their own spread. */
function above(count: number, usual: number[]): number {
  const m = mean(usual)
  const spread = Math.sqrt(mean(usual.map(n => (n - m) ** 2)))
  return (count - m) / Math.max(1.2, Math.sqrt(m), spread)
}

// ── What was caught, kept in this browser ──

export interface Caught {
  id: string
  at: number
  login: string
  name: string
  reasons: LiveReason[]
  /** Set once Twitch has made the clip. */
  url?: string
  editUrl?: string
  thumb?: string
  title?: string
  /** marked: noted only. making: Twitch is working on it. failed: no clip came of it. */
  state: 'marked' | 'making' | 'ready' | 'failed'
  why?: string
}
export const CAUGHT_KEY = 'sm_live_caught'
export const CAUGHT_KEPT = 100

export function readCaught(raw: string | null): Caught[] {
  try {
    const list = JSON.parse(raw ?? '[]')
    if (!Array.isArray(list)) return []
    return list.filter((c): c is Caught => !!c && typeof c.id === 'string' && typeof c.at === 'number' && typeof c.login === 'string' && Array.isArray(c.reasons)
      && ['marked', 'making', 'ready', 'failed'].includes(c.state) && [c.url, c.editUrl, c.thumb].every(u => u === undefined || /^https:\/\//.test(u)))
      .map(c => ({ ...c, reasons: c.reasons.filter(r => r in LIVE_REASONS) })).slice(0, CAUGHT_KEPT)
  } catch { return [] }
}

/** Chat answers a few seconds after the thing happens: typing, and the stream's own delay. */
const CHAT_LAG_S = 8

/**
 * Where chat's reactions fall inside a recording of the same stream. A recorder
 * finishes writing its file when the recording stops, so the file's own date
 * is its end. Offered, never assumed: a copy downloaded later has a later date.
 */
export function marksInRecording(caught: Caught[], endedAt: number, seconds: number): { at: number; caught: Caught }[] {
  const began = endedAt - seconds * 1000
  return caught.map(c => ({ at: (c.at - began) / 1000 - CHAT_LAG_S, caught: c })).filter(m => m.at >= 2 && m.at <= seconds - 2).sort((a, b) => a.at - b.at)
}
