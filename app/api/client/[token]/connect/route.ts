export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { CLIENT_CONNECT_COOKIE } from '@/lib/client-connect'
import { CLIENT_CONNECT_START, findClientLink, isClientPlatform } from '@/lib/client-link'

/**
 * A client pressed Connect on their page. Answers where to send them, and leaves
 * the cookie the callback needs (lib/client-connect.ts).
 *
 * JSON only: a browser lets no other site send that without asking us first, so
 * nobody's account can be handed to an agency by a link or a form they didn't press.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'Unsupported request' }, { status: 415 })
  }
  const { platform } = await request.json().catch(() => ({}))
  if (!isClientPlatform(platform) || platform === 'bluesky') return NextResponse.json({ error: 'Pick a platform from the list.' }, { status: 400 })

  let link
  try {
    link = await findClientLink(getSupabaseAdmin(), token)
  } catch (err) {
    console.error('[client/connect]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Something went wrong. Try again in a moment.' }, { status: 500 })
  }
  if (!link) return NextResponse.json({ error: 'This link is no longer on. Ask for a new one.' }, { status: 404 })

  const answer = NextResponse.json({ url: `${CLIENT_CONNECT_START[platform]}?client=1` })
  answer.cookies.set(CLIENT_CONNECT_COOKIE, link.token, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge:   60 * 30,
    path:     '/api',
  })
  return answer
}
