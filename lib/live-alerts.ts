// Go-live alerts: when a Twitch channel starts streaming, post to the
// creator's connected platforms.
//
// Pure logic, so the settings page can use it in the browser and
// scripts/test-live-alerts.mjs can load it without a build. The Twitch API
// calls are in lib/twitch.ts, and the webhook signature check is in
// lib/twitch-verify.ts because it needs node:crypto.

import { X_NEEDS_PRO_OR_BOOSTER } from './x-posting'

export const DEFAULT_TEMPLATE = '{name} is live on Twitch: {title}\n\n{url}'
export const MAX_TEMPLATE_CHARS = 500
/** A stream that drops and restarts gets a new id; this keeps it to one alert. */
export const COOLDOWN_MINUTES = 30
/**
 * Shown from the moment an alert asks Twitch to subscribe until Twitch calls
 * our webhook to confirm it. If it never clears, the webhook is not reachable.
 */
export const WAITING_NOTE = 'Waiting for Twitch to confirm this channel. This usually takes a few seconds; reload to check.'

export interface AlertVars {
  name:  string
  title: string
  game:  string
  url:   string
}

const PLACEHOLDER = /\{(name|title|game|url)\}/g

/**
 * Fills {name}, {title}, {game} and {url}. On a line where a field came out
 * empty (a stream with no title), the spacing and the dangling ':' or ',' it
 * leaves are tidied; every other line is kept exactly as written.
 */
export function renderAlert(template: string, vars: AlertVars): string {
  return template
    .split('\n')
    .map(line => {
      let emptied = false
      const filled = line.replace(PLACEHOLDER, (_, key: keyof AlertVars) => {
        const value = (vars[key] ?? '').trim()
        if (!value) emptied = true
        return value
      })
      if (!emptied) return filled.trimEnd()
      return filled.replace(/[ \t]{2,}/g, ' ').replace(/\s+([:,.!?])/g, '$1').replace(/[:,\-–]\s*$/, '').trim()
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export const DEFAULT_KICK_TEMPLATE = '{name} is live on Kick: {title}\n\n{url}'

// Kick channels share the live_alerts row shape (lib/kick.ts): their id is
// stored as `kick:<broadcaster_user_id>`, so a Twitch id can never match one.
export const KICK_PREFIX = 'kick:'
export const kickChannelKey = (broadcasterId: string) => `${KICK_PREFIX}${broadcasterId}`
export const isKickChannel = (channelId: string | null | undefined) => !!channelId?.startsWith(KICK_PREFIX)
export const kickBroadcasterId = (channelId: string) => channelId.slice(KICK_PREFIX.length)
export type StreamService = 'twitch' | 'kick'
export const serviceOf = (channelId: string | null | undefined): StreamService => (isKickChannel(channelId) ? 'kick' : 'twitch')
/** The public address of a channel, for the {url} placeholder. */
export function channelUrl(channelId: string, login: string): string {
  return isKickChannel(channelId) ? `https://kick.com/${login}` : `https://twitch.tv/${login}`
}

/** A Kick slug from 'name', '@name' or a kick.com link. */
export function normalizeKickSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let s = raw.trim()
  const link = s.match(/kick\.com\/([A-Za-z0-9_-]+)/i)
  if (link) s = link[1]
  s = s.replace(/^@/, '').toLowerCase()
  return /^[a-z0-9_-]{3,25}$/.test(s) ? s : null
}

/** A Twitch login from whatever was typed: 'name', '@name', or a twitch.tv link. */
export function normalizeTwitchLogin(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let s = raw.trim()
  const link = s.match(/twitch\.tv\/([A-Za-z0-9_]+)/i)
  if (link) s = link[1]
  s = s.replace(/^@/, '').toLowerCase()
  return /^[a-z0-9_]{3,25}$/.test(s) ? s : null
}

export function validateTemplate(raw: unknown, fallback: string = DEFAULT_TEMPLATE): { ok: true; template: string } | { ok: false; error: string } {
  const template = typeof raw === 'string' && raw.trim() ? raw.trim() : fallback
  if (template.length > MAX_TEMPLATE_CHARS) return { ok: false, error: `Keep the message under ${MAX_TEMPLATE_CHARS} characters.` }
  return { ok: true, template }
}

/**
 * The platforms an alert may post to: ones SocialMate can post text to on its
 * own (`allowed`), that this person has connected, and X only when they can
 * post there (lib/x-posting.ts).
 */
export function checkAlertPlatforms(
  raw: unknown,
  ctx: { allowed: readonly string[]; connected: string[]; xAllowed: boolean; paidOnly: string[] },
): { ok: true; platforms: string[] } | { ok: false; error: string } {
  const platforms = Array.isArray(raw) ? Array.from(new Set(raw.filter((p): p is string => typeof p === 'string'))) : []
  if (!platforms.length) return { ok: false, error: 'Pick at least one place to post the alert.' }
  for (const p of platforms) {
    if (!ctx.allowed.includes(p)) return { ok: false, error: `Alerts can't post to ${p} yet.` }
    if (!ctx.connected.includes(p)) return { ok: false, error: `Connect ${p} on the Accounts page first.` }
    if (ctx.paidOnly.includes(p) && !ctx.xAllowed) return { ok: false, error: X_NEEDS_PRO_OR_BOOSTER }
  }
  return { ok: true, platforms }
}

/**
 * Whether a stream start should post. Never twice for one stream, and never
 * within the cooldown of the last alert.
 */
export function shouldAlert(
  last: { last_stream_id: string | null; last_alert_at: string | null },
  streamId: string,
  now: Date,
): boolean {
  if (last.last_stream_id && last.last_stream_id === streamId) return false
  if (last.last_alert_at && now.getTime() - new Date(last.last_alert_at).getTime() < COOLDOWN_MINUTES * 60_000) return false
  return true
}
