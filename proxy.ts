import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
// Routes that require authentication; redirect to /login if no session. The
// list is shared with the sitemap so the two cannot disagree.
import { isProtectedPath } from '@/lib/protected-paths'
import { hasVerifiedFactor, needsSecondFactor } from '@/lib/mfa'
import { REFERRAL_COOKIE, REFERRAL_COOKIE_MAX_AGE_SECONDS, referralCodeFromUrl } from '@/lib/referral-code'
import { COMPOSE_RETURN_COOKIE, SETUP_RETURN_COOKIE, setupReturnPath } from '@/lib/setup-state'
import { customHost } from '@/lib/bio-page'

// Attach the referral capture (?ref=CODE, or the /refer/CODE landing page) to
// a response. Runs on every route: referral links land on public marketing
// pages, not just protected ones. auth/callback credits the signup from this
// cookie.
function captureRefCode(request: NextRequest, response: NextResponse): NextResponse {
  const refCode = referralCodeFromUrl(request.nextUrl)
  if (refCode) {
    response.cookies.set(REFERRAL_COOKIE, refCode, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: REFERRAL_COOKIE_MAX_AGE_SECONDS,
      path: '/',
      sameSite: 'lax',
    })
  }
  return response
}

export async function proxy(request: NextRequest) {
  // Somebody's own domain, pointed at their Link in Bio page. /l/[slug] looks
  // the domain up; none of our other pages are served on it.
  const ownDomain = customHost(request.headers.get('host'))
  if (ownDomain) return NextResponse.rewrite(new URL(`/l/${ownDomain}`, request.url))

  const { pathname } = request.nextUrl
  const isProtected = isProtectedPath(pathname)

  // PUBLIC ROUTES: no auth call at all.
  //
  // supabase.auth.getUser() is a NETWORK round trip to Supabase Auth to validate
  // the JWT. The matcher below covers every page (only static assets are
  // excluded), so this used to run on the landing page, every /blog post, every
  // /vs page, /pricing, /signup — and /login itself. On all of those the result
  // was computed and then thrown away, because `user` is only ever read by the
  // isProtected guard below. That is a full auth round trip added to the TTFB of
  // pages that never needed it.
  //
  // Token refresh is unaffected in practice: the browser client has
  // autoRefreshToken on, and any navigation into a protected route still runs
  // the full session handling below.
  if (!isProtected) {
    return captureRefCode(request, NextResponse.next({ request }))
  }

  // PROTECTED ROUTES: full session handling (validates + refreshes cookies).
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    const loginUrl = new URL('/login', request.url)
    // MUST be `redirect` — app/login/page.tsx reads searchParams.get('redirect').
    // This was `next`, which the login page ignores, so anyone deep-linked into
    // a protected route landed on /dashboard after signing in instead of the
    // page they actually asked for. See the CLAUDE.md gotcha.
    // With the query, so /settings?tab=Plan opens on that tab after signing in.
    const query = new URLSearchParams(request.nextUrl.search)
    query.delete('_rsc') // Next's own marker on in-app navigations, never part of the page
    const search = query.toString()
    loginUrl.searchParams.set('redirect', search ? `${pathname}?${search}` : pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Two-factor on and the code not entered yet: /login asks for it, then sends
  // them on to this page (lib/mfa.ts). The token is read only for an account
  // that has a factor, and getUser just had Supabase accept it.
  if (hasVerifiedFactor(user)) {
    const { data: { session } } = await supabase.auth.getSession()
    if (needsSecondFactor(user, session?.access_token)) {
      const codeUrl = new URL('/login', request.url)
      codeUrl.searchParams.set('redirect', pathname + request.nextUrl.search)
      const redirect = NextResponse.redirect(codeUrl)
      supabaseResponse.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie))
      return redirect
    }
  }

  // A connect that setup or Compose started comes back to /accounts like every other
  // one; send it back where it started before the accounts page is even downloaded.
  const cameFrom = (cookie: string, page: '/onboarding' | '/compose') =>
    setupReturnPath(pathname, request.nextUrl.searchParams, request.cookies.get(cookie)?.value, page)
  const backTo = cameFrom(SETUP_RETURN_COOKIE, '/onboarding') ?? cameFrom(COMPOSE_RETURN_COOKIE, '/compose')
  if (backTo) {
    const redirect = NextResponse.redirect(new URL(backTo, request.url))
    // Keep any session cookies Supabase just refreshed.
    supabaseResponse.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie))
    redirect.cookies.delete(SETUP_RETURN_COOKIE)
    redirect.cookies.delete(COMPOSE_RETURN_COOKIE)
    return redirect
  }

  return captureRefCode(request, supabaseResponse)
}

// Pages only. Every request this matches is a billed invocation of its own,
// before the route runs. On Nov 19, 2026, the day Vercel paused the Hobby team
// for CPU, Observability showed it running 8.1K times, more than every function
// together in the same window (about 4.5K). It used to match /api/* too, where
// it did nothing (no API route is a protected path, so each passed straight
// through, the ?ref= check its only work), and files such as the demo video
// (fetched in ranges, one request per piece), sw.js, manifest.json, robots.txt
// and sitemap.xml. API routes check their own session.
export const config = {
  matcher: [
    '/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm|mp3|txt|xml|json|js|css|map|woff2?|pdf)$).*)',
  ],
}
