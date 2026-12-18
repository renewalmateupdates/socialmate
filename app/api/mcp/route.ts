/**
 * SocialMate's remote MCP server (streamable HTTP, stateless, JSON responses).
 *
 * Claude and ChatGPT connect here with an OAuth access token from Supabase's
 * OAuth 2.1 server (the person signs in to SocialMate and approves on
 * /oauth/consent). Without a valid token the answer is 401 with the
 * WWW-Authenticate challenge the MCP authorization spec asks for, which is how
 * a client finds /.well-known/oauth-protected-resource and starts sign-in.
 *
 * Cost: one Vercel function call per MCP message, a Supabase auth check, one
 * usage_events count and insert. No AI, no new service.
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { getSignedInUser } from '@/lib/mfa'
import { bearerOf, supabaseForToken } from '@/lib/request-supabase'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { recordUsage } from '@/lib/usage'
import { buildMcpServer } from '@/lib/mcp/server'
import {
  MCP_PER_HOUR, devSessionTokensAllowed, MCP_USAGE_EVENT, RATE_LIMITED_MESSAGE, isOAuthClientToken, makeBurstLimiter,
  siteOrigin, tokenClaims, wwwAuthenticate,
} from '@/lib/mcp/core'

const burst = makeBurstLimiter()

function unauthorized(origin: string, invalid: boolean): Response {
  return new Response(JSON.stringify({ error: invalid ? 'invalid_token' : 'unauthorized' }), {
    status: 401,
    headers: { 'content-type': 'application/json', 'www-authenticate': wwwAuthenticate(origin, invalid ? 'invalid_token' : undefined) },
  })
}

function rpcError(status: number, message: string): Response {
  return new Response(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }), {
    status, headers: { 'content-type': 'application/json' },
  })
}

/** Tool calls this account made over the last hour, across every instance. */
async function callsLastHour(userId: string): Promise<number | null> {
  const since = new Date(Date.now() - 3_600_000).toISOString()
  const { count, error } = await getSupabaseAdmin()
    .from('usage_events').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('event_type', MCP_USAGE_EVENT).gte('created_at', since)
  if (error) { console.warn('[mcp] hourly count failed:', error.message); return null }
  return count ?? 0
}

async function handle(request: Request): Promise<Response> {
  const origin = siteOrigin(process.env, request.url)
  const token = bearerOf(request)
  if (!token) return unauthorized(origin, false)
  if (!isOAuthClientToken(tokenClaims(token)) && !devSessionTokensAllowed(process.env)) return unauthorized(origin, true)

  const supabase = supabaseForToken(token)
  const { data: { user }, error } = await getSignedInUser(supabase, token)
  if (error) console.warn('[mcp] token refused:', error.message)
  if (!user) return unauthorized(origin, true)

  // Only tool calls count toward the limits; listing tools is free.
  const body = request.method === 'POST' ? await request.json().catch(() => null) : undefined
  const messages = Array.isArray(body) ? body : body ? [body] : []
  const toolCalls = messages.filter((m: { method?: string }) => m?.method === 'tools/call')
  if (toolCalls.length > 0) {
    for (let i = 0; i < toolCalls.length; i++) {
      if (!burst(user.id)) return rpcError(429, RATE_LIMITED_MESSAGE)
    }
    const used = await callsLastHour(user.id)
    if (used !== null && used + toolCalls.length > MCP_PER_HOUR) return rpcError(429, RATE_LIMITED_MESSAGE)
    for (const call of toolCalls) {
      recordUsage(getSupabaseAdmin(), user.id, MCP_USAGE_EVENT, {
        tool: String((call as { params?: { name?: string } }).params?.name ?? ''),
        client_id: String(tokenClaims(token)?.client_id ?? ''),
      })
    }
  }

  const server = buildMcpServer({ user, token, origin, supabase })
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  try {
    return await transport.handleRequest(request, body === undefined ? undefined : { parsedBody: body })
  } finally {
    // Stateless: nothing is kept between requests.
    void server.close().catch(() => {})
  }
}

export async function POST(request: Request) { return handle(request) }
export async function GET(request: Request) { return handle(request) }
export async function DELETE(request: Request) { return handle(request) }
