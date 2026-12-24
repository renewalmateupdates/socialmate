import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

export const dynamic = 'force-dynamic'

/**
 * /start?from=tool — where a free tool's "Schedule this post" button goes.
 *
 * Signed in: straight to Compose, which picks up the post the tool saved in
 * this browser. Not signed in: to signup, after which onboarding's first-post
 * step uses the same post (new accounts always go through onboarding).
 *
 * /start?from=tool-image is the image tools' "Use in a post" (lib/tool-image.ts):
 * the same two paths, and Compose attaches the image the tool kept in this
 * browser. After a signup it waits there until the person opens Compose.
 *
 * /start?from=clip is the clip maker's "Post" (lib/clips/handoff.ts): the clip
 * waits in this browser and Video Studio takes it, after signing up and
 * connecting TikTok if need be.
 *
 * The public pages skip the auth round trip (see proxy.ts), so this one
 * small route does it, only when someone clicks.
 */
export async function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get('from')
  const from = param === 'tool' || param === 'tool-image' ? param : null
  const clip = param === 'clip'
  const next = clip ? '/tiktok/studio?from=clip' : from ? `/compose?from=${from}` : '/compose'
  const note = clip ? 'clip' : from

  let signedIn = false, needsSetup = false
  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } },
    )
    const { data: { user } } = await supabase.auth.getUser()
    signedIn = !!user
    // Signed up from a free tool and skipped setup (lib/account-first.ts): setup's
    // first post opens with what they wrote. A clip goes straight to Video Studio.
    if (user && from) {
      const { data, error } = await supabase.from('profiles').select('onboarding_completed').eq('id', user.id).maybeSingle()
      if (error) console.warn('[start] setup check failed:', error.message)
      needsSetup = !error && !data?.onboarding_completed
    }
  } catch (err) {
    // Unknown is treated as signed out: signup offers a sign-in link anyway.
    console.warn('[start] session check failed:', err)
  }

  const target = signedIn
    ? needsSetup ? '/onboarding' : next
    : `/signup?redirect=${encodeURIComponent(next)}${note ? `&from=${note}` : ''}`
  const res = NextResponse.redirect(new URL(target, request.url))
  res.headers.set('Cache-Control', 'no-store')
  res.headers.set('X-Robots-Tag', 'noindex')
  return res
}
