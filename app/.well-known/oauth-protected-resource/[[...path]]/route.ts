/**
 * RFC 9728 protected resource metadata for the MCP server at /api/mcp, served
 * at /.well-known/oauth-protected-resource and at the path-suffixed
 * /.well-known/oauth-protected-resource/api/mcp that clients try first.
 * It names Supabase's OAuth 2.1 server as the authorization server.
 */
import { protectedResourceMetadata, siteOrigin } from '@/lib/mcp/core'

export const dynamic = 'force-dynamic'

export function GET(request: Request) {
  const body = protectedResourceMetadata(siteOrigin(process.env, request.url), process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
  return Response.json(body, {
    headers: { 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' },
  })
}
