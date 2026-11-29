export const dynamic = 'force-dynamic'
import { createServerClient } from '@supabase/ssr'
import { failedLinkPath } from '@/lib/new-account'
import { finishLinkSignIn } from '@/lib/sign-in'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse, after } from 'next/server'
import type { NextRequest } from 'next/server'

// Where a link with a code lands: Google sign-in, and email links sent before
// the Nov 29, 2026 template change. Email links now go to app/auth/confirm,
// which works in any browser. Both finish with finishLinkSignIn (lib/sign-in.ts).
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  let exchangeErrorCode: string | undefined

  if (code) {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { session }, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
    if (exchangeError) {
      // pkce_code_verifier_not_found: the link opened in another browser than
      // the one the signup started in (lib/new-account.ts, failedLinkPath).
      exchangeErrorCode = exchangeError.code
      console.warn('[auth/callback] code exchange failed:', exchangeError.code ?? '', exchangeError.message)
    }

    if (session?.user) {
      const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      // The first sign-in's cookies, the two reads that pick the next page and
      // the bookkeeping in after(). ?redirect= comes from the login page's
      // Google sign-in, and is used only when it is a path on this site.
      const next = await finishLinkSignIn({
        supabase,
        admin,
        cookieStore,
        user: session.user,
        redirect: requestUrl.searchParams.get('redirect'),
        later: after,
      })
      return NextResponse.redirect(new URL(next, requestUrl.origin))
    }
  }

  // No session: the sign-in page says why (lib/new-account.ts, failedLinkPath).
  return NextResponse.redirect(new URL(failedLinkPath(requestUrl.searchParams, exchangeErrorCode), requestUrl.origin))
}
