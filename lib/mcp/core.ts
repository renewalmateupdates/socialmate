/**
 * SocialMate's MCP server: the parts with no Next.js or network in them, so
 * scripts/test-mcp.mjs can load them.
 *
 * Auth follows the MCP authorization spec (2025-06-18): the server is an OAuth
 * 2.1 protected resource, publishes RFC 9728 metadata naming Supabase's OAuth
 * 2.1 server as its authorization server, and answers 401 with a
 * WWW-Authenticate header pointing at that metadata. Tokens are Supabase
 * access tokens, so every route the tools call still asks getSignedInUser()
 * who is calling and row security still applies.
 */

export const MCP_PATH = '/api/mcp'
export const MCP_SERVER_NAME = 'socialmate'
export const MCP_SERVER_VERSION = '1.0.0'

/** Tool calls per account: a burst per minute (per instance) and an hourly cap (shared). */
export const MCP_PER_MINUTE = 20
export const MCP_PER_HOUR = 120
/** usage_events row written per tool call; the hourly cap counts these. */
export const MCP_USAGE_EVENT = 'mcp_call'

/**
 * The origin clients reached us on. The resource in the metadata must match
 * the URL the client connected to, so the request wins over configuration
 * (a preview deploy is its own resource).
 */
export function siteOrigin(env: Record<string, string | undefined>, requestUrl?: string): string {
  if (requestUrl) return new URL(requestUrl).origin
  const fromEnv = env.NEXT_PUBLIC_APP_URL
  return fromEnv ? fromEnv.replace(/\/+$/, '') : 'https://socialmate.studio'
}

/** Supabase's OAuth 2.1 server is the authorization server (its issuer is /auth/v1). */
export function authorizationServer(supabaseUrl: string): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/auth/v1`
}

/** RFC 9728 protected resource metadata for this server. */
export function protectedResourceMetadata(origin: string, supabaseUrl: string) {
  return {
    resource: `${origin}${MCP_PATH}`,
    authorization_servers: [authorizationServer(supabaseUrl)],
    bearer_methods_supported: ['header'],
    scopes_supported: ['openid', 'email', 'profile'],
    resource_name: 'SocialMate',
    resource_documentation: `${origin}/mcp`,
  }
}

export function resourceMetadataUrl(origin: string): string {
  return `${origin}/.well-known/oauth-protected-resource${MCP_PATH}`
}

/** The 401 challenge (RFC 9728 section 5.1). */
export function wwwAuthenticate(origin: string, error?: 'invalid_token'): string {
  const parts = [`resource_metadata="${resourceMetadataUrl(origin)}"`]
  if (error) parts.unshift(`error="${error}"`)
  return `Bearer ${parts.join(', ')}`
}

/** A JWT's claims, unverified. Only read after Supabase has accepted the token. */
export function tokenClaims(token: string | null | undefined): Record<string, unknown> | null {
  const payload = token?.split('.')[1]
  if (!payload) return null
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const json = Buffer.from(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='), 'base64').toString('utf8')
    const claims = JSON.parse(json)
    return claims && typeof claims === 'object' ? claims : null
  } catch {
    return null
  }
}

/**
 * Only a token Supabase's OAuth server issued to a client (it carries
 * client_id) is taken here. A browser session token is not: it was never
 * granted to an MCP client, and the spec says a server takes only tokens
 * issued for it.
 */
export function isOAuthClientToken(claims: Record<string, unknown> | null): boolean {
  return typeof claims?.client_id === 'string' && claims.client_id.length > 0
}

/**
 * A local walk (npm run dev, MCP Inspector) before Supabase's OAuth server is
 * on: a plain session token is taken only when the dev server runs with
 * MCP_DEV_SESSION_TOKENS=1. Never in a production build.
 */
export function devSessionTokensAllowed(env: Record<string, string | undefined>): boolean {
  return env.NODE_ENV === 'development' && env.MCP_DEV_SESSION_TOKENS === '1'
}

/** A sliding one-minute window per account, kept in memory on this instance. */
export function makeBurstLimiter(limit = MCP_PER_MINUTE, windowMs = 60_000) {
  const hits = new Map<string, number[]>()
  return function allow(key: string, now = Date.now()): boolean {
    const recent = (hits.get(key) ?? []).filter(t => now - t < windowMs)
    if (recent.length >= limit) { hits.set(key, recent); return false }
    recent.push(now)
    hits.set(key, recent)
    if (hits.size > 5000) {
      Array.from(hits.entries()).forEach(([k, v]) => { if (!v.some(t => now - t < windowMs)) hits.delete(k) })
    }
    return true
  }
}

export const RATE_LIMITED_MESSAGE =
  `Too many SocialMate requests from this account. The limit is ${MCP_PER_MINUTE} a minute and ${MCP_PER_HOUR} an hour; try again shortly.`

/**
 * A time the person meant. It must name its offset (Z or +hh:mm), since a bare
 * "2026-12-20T09:00" means a different moment in every time zone.
 */
export function scheduledAtProblem(value: string, now = new Date()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return 'scheduled_at must be an ISO 8601 time with its offset, like 2026-12-20T14:00:00Z or 2026-12-20T09:00:00-05:00.'
  }
  const at = Date.parse(value)
  if (Number.isNaN(at)) return 'scheduled_at is not a real time.'
  if (at <= now.getTime()) return 'scheduled_at must be in the future.'
  return null
}

/** What a route answered, as text a model can read and repeat. */
export function routeErrorText(status: number, body: unknown): string {
  const b = (body ?? {}) as Record<string, unknown>
  const msg = typeof b.error === 'string' ? b.error : `SocialMate answered ${status}.`
  const extra = typeof b.upgrade === 'string' ? ` ${b.upgrade}.` : ''
  const href = typeof b.upgradeHref === 'string' ? ` https://socialmate.studio${b.upgradeHref}` : ''
  return `${msg}${extra}${href}`.trim()
}

/** Account fields safe to show. Never a token or secret. */
export function publicAccount(row: Record<string, unknown>) {
  const name = row.account_name ?? row.username ?? row.handle ?? null
  return {
    platform: String(row.platform ?? ''),
    name: typeof name === 'string' ? name : null,
    workspace_id: typeof row.workspace_id === 'string' ? row.workspace_id : null,
  }
}

/** A queued post, trimmed to what a person scanning their queue needs. */
export function publicPost(row: Record<string, unknown>) {
  const content = typeof row.content === 'string' ? row.content : ''
  return {
    id: String(row.id ?? ''),
    status: String(row.status ?? ''),
    scheduled_at: typeof row.scheduled_at === 'string' ? row.scheduled_at : null,
    platforms: Array.isArray(row.platforms) ? row.platforms.map(String) : [],
    workspace_id: typeof row.workspace_id === 'string' ? row.workspace_id : null,
    content: content.length > 280 ? `${content.slice(0, 277)}...` : content,
    can_manage: row.can_manage !== false,
  }
}
