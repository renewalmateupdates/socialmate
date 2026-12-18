/**
 * The Supabase client for a route, signed in as whoever is calling.
 *
 * The browser sends its session in cookies. The MCP server (app/api/mcp) and
 * the routes that already took a token send `Authorization: Bearer <access
 * token>` instead: a Supabase access token, including one Supabase's OAuth 2.1
 * server issued to Claude or ChatGPT. Either way the route still asks
 * getSignedInUser() who is calling; nothing here trusts a user id.
 */
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export function bearerOf(request: Request): string | null {
  const header = request.headers.get('authorization')
  if (!header || !/^Bearer\s+/i.test(header)) return null
  const token = header.replace(/^Bearer\s+/i, '').trim()
  return token || null
}

export function supabaseForToken(token: string): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { autoRefreshToken: false, persistSession: false },
    },
  )
}

/** A bearer token when the request carries one, else the cookie session. */
export async function supabaseForRequest(request: Request): Promise<{ supabase: SupabaseClient; bearer: string | null }> {
  const bearer = bearerOf(request)
  if (bearer) return { supabase: supabaseForToken(bearer), bearer }
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          // A route handler may set cookies; a token caller has none to refresh.
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch { /* read-only context */ }
        },
      },
    },
  ) as unknown as SupabaseClient
  return { supabase, bearer: null }
}
