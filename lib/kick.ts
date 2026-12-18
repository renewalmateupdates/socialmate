// Kick API calls for go-live alerts (Dec 18, 2026).
//
// Like lib/twitch.ts, everything uses an app access token (client
// credentials), so a creator never connects Kick: Kick's docs say "App access
// tokens allow you to subscribe to events from any channel given you supply
// the user ID of that channel" (docs.kick.com, Events > Introduction).
//
// Kick sends webhooks to one URL set on the app in kick.com/settings/developer
// ("Enable Webhooks"), which must be https://socialmate.studio/api/kick/webhook.
// The subscribe call carries no callback URL.
//
// A Kick channel lives in the same live_alerts row shape as Twitch, with its
// id stored as `kick:<broadcaster_user_id>` in twitch_user_id, its slug in
// twitch_login and its display name in twitch_name (see lib/live-alerts.ts,
// kickChannelKey). That keeps the table, the uniqueness rule and every alert
// path unchanged.

import { createVerify } from 'node:crypto'

const API = 'https://api.kick.com/public/v1'

export function kickConfigured(): boolean {
  return !!process.env.KICK_CLIENT_ID && !!process.env.KICK_CLIENT_SECRET
}

let cached: { token: string; expiresAt: number } | null = null

async function appToken(force = false): Promise<string> {
  if (!force && cached && cached.expiresAt > Date.now() + 60_000) return cached.token
  const res = await fetch('https://id.kick.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type:    'client_credentials',
      client_id:     process.env.KICK_CLIENT_ID ?? '',
      client_secret: process.env.KICK_CLIENT_SECRET ?? '',
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`Kick token request failed (${res.status})`)
  const data = await res.json() as { access_token: string; expires_in?: number }
  cached = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 }
  return cached.token
}

async function kick(path: string, init: RequestInit = {}): Promise<Response> {
  const call = async (token: string) => fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json', ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(8000),
  })
  let res = await call(await appToken())
  if (res.status === 401) res = await call(await appToken(true))
  return res
}

export interface KickChannel { id: string; slug: string; name: string; title: string; category: string }

interface ChannelRow {
  broadcaster_user_id?: number
  slug?: string
  stream_title?: string
  category?: { name?: string } | null
}

function toChannel(row: ChannelRow | undefined): KickChannel | null {
  if (!row?.broadcaster_user_id || !row.slug) return null
  return {
    id:       String(row.broadcaster_user_id),
    slug:     row.slug,
    name:     row.slug,
    title:    row.stream_title ?? '',
    category: row.category?.name ?? '',
  }
}

/** A public Kick channel by its slug (the part after kick.com/). */
export async function lookupKickChannel(slug: string): Promise<KickChannel | null> {
  const res = await kick(`/channels?slug=${encodeURIComponent(slug)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Kick channel lookup failed (${res.status})`)
  const data = await res.json() as { data?: ChannelRow[] }
  return toChannel(data.data?.[0])
}

/** The channel's current stream title and category. */
export async function kickChannelInfo(broadcasterId: string): Promise<{ title: string; game: string } | null> {
  const res = await kick(`/channels?broadcaster_user_id=${encodeURIComponent(broadcasterId)}`)
  if (!res.ok) return null
  const data = await res.json() as { data?: ChannelRow[] }
  const ch = toChannel(data.data?.[0])
  return ch ? { title: ch.title, game: ch.category } : null
}

const EVENT = 'livestream.status.updated'

/** Subscribe to a channel's go-live, reusing a subscription that already exists. */
export async function ensureKickLiveSub(broadcasterId: string): Promise<{ id: string; fresh: boolean }> {
  const list = await kick(`/events/subscriptions?broadcaster_user_id=${encodeURIComponent(broadcasterId)}`)
  if (list.ok) {
    const data = await list.json() as { data?: { id?: string; event?: string; broadcaster_user_id?: number }[] }
    const found = (data.data ?? []).find(s => s.event === EVENT && String(s.broadcaster_user_id) === broadcasterId && s.id)
    if (found?.id) return { id: found.id, fresh: false }
  }
  const res = await kick('/events/subscriptions', {
    method: 'POST',
    body: JSON.stringify({ method: 'webhook', events: [{ name: EVENT, version: 1 }], broadcaster_user_id: Number(broadcasterId) }),
  })
  if (!res.ok) throw new Error(`Kick subscribe failed (${res.status}): ${(await res.text()).slice(0, 200)}`)
  const data = await res.json() as { data?: { subscription_id?: string; error?: string | null }[] }
  const row = data.data?.[0]
  if (!row?.subscription_id) throw new Error(`Kick subscribe returned no id${row?.error ? `: ${row.error}` : ''}`)
  return { id: row.subscription_id, fresh: true }
}

export async function deleteKickSub(id: string): Promise<void> {
  const res = await kick(`/events/subscriptions?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 404) throw new Error(`Kick unsubscribe failed (${res.status})`)
}

// ── Webhook signature ───────────────────────────────────────────────────────
// Kick signs `${messageId}.${timestamp}.${rawBody}` with RSA PKCS#1 v1.5 and
// SHA-256, base64 in Kick-Event-Signature. The public key is fetched from
// /public-key (it can rotate). The docs show it both as JSON
// ({ data: { public_key } }) and as a raw PEM body, so both are accepted.

let keyCache: { pem: string; at: number } | null = null

export function pemFromPublicKeyResponse(text: string): string | null {
  const t = text.trim()
  if (t.startsWith('-----BEGIN')) return t
  try {
    const j = JSON.parse(t) as { data?: { public_key?: string }; public_key?: string }
    const k = j.data?.public_key ?? j.public_key
    return typeof k === 'string' && k.includes('BEGIN') ? k.trim() : null
  } catch { return null }
}

async function kickPublicKey(force = false): Promise<string | null> {
  if (!force && keyCache && Date.now() - keyCache.at < 6 * 3600_000) return keyCache.pem
  const res = await fetch(`${API}/public-key`, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) return keyCache?.pem ?? null
  const pem = pemFromPublicKeyResponse(await res.text())
  if (pem) keyCache = { pem, at: Date.now() }
  return pem ?? keyCache?.pem ?? null
}

export function verifyWithKey(pem: string, h: { id: string | null; timestamp: string | null; signature: string | null }, raw: string): boolean {
  if (!h.id || !h.timestamp || !h.signature) return false
  try {
    const v = createVerify('RSA-SHA256')
    v.update(`${h.id}.${h.timestamp}.${raw}`)
    v.end()
    return v.verify(pem, Buffer.from(h.signature, 'base64'))
  } catch { return false }
}

/** True only for a message Kick signed. Retries once with a fresh key (rotation). */
export async function verifyKickMessage(h: { id: string | null; timestamp: string | null; signature: string | null }, raw: string): Promise<boolean> {
  const pem = await kickPublicKey()
  if (pem && verifyWithKey(pem, h, raw)) return true
  const fresh = await kickPublicKey(true)
  return !!fresh && fresh !== pem && verifyWithKey(fresh, h, raw)
}
