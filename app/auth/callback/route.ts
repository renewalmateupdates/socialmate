export const dynamic = 'force-dynamic'
import { createServerClient } from '@supabase/ssr'
import { failedLinkPath, isFirstSignIn } from '@/lib/new-account'
import { ensurePersonalWorkspace, recordSignIn, startNewAccount } from '@/lib/sign-in'
import { REFERRAL_COOKIE } from '@/lib/referral-code'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse, after } from 'next/server'
import type { NextRequest } from 'next/server'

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
      const user = session.user
      const adminSupabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )

      // One answer to "is this the account's first sign-in?", used by every
      // new-account step. It is not simply "created in the last minute": see
      // lib/new-account.ts for the email signups that rule silently dropped.
      const isNewAccount = isFirstSignIn(user)
      // Where it came from, onboarding's TikTok lead and the attribution
      // cookies: the same steps a first password sign-in takes
      // (app/api/auth/track-login). Cookies go out with this response, so
      // they change here, never in after().
      const attribution = isNewAccount ? startNewAccount(cookieStore, user) : {}
      const refCode = cookieStore.get(REFERRAL_COOKIE)?.value

      // The only waits before the redirect, side by side: the personal
      // workspace the next page loads, and whether onboarding is done, which
      // picks that page. Everything else is in recordSignIn, after the redirect
      // (lib/sign-in.ts says why: the callback took 1.31 s at p75).
      const [, profileResult] = await Promise.all([
        ensurePersonalWorkspace(adminSupabase, user.id),
        supabase
          .from('profiles')
          .select('onboarding_completed')
          .eq('id', user.id)
          .maybeSingle(),
      ])
      if (profileResult.error) console.warn('[auth/callback] profile read failed:', profileResult.error.message)
      const profile = profileResult.data

      // Cookies go out with this response, so they change here, never in after().
      if (refCode) cookieStore.delete(REFERRAL_COOKIE)

      // The referral, the welcome email and newsletter choice, the login count
      // and the signup source: nothing the next page reads.
      after(() => recordSignIn(adminSupabase, user, { isNewAccount, attribution, refCode }))

      // Read the ?redirect= param passed through from the login page (Google OAuth path)
      const redirectParam = requestUrl.searchParams.get('redirect')
      const defaultRedirect = profile?.onboarding_completed ? '/dashboard' : '/onboarding'
      // Only use redirectParam for authenticated pages — skip onboarding redirect check
      const finalRedirect = !profile?.onboarding_completed
        ? '/onboarding'
        : (redirectParam || defaultRedirect)
      return NextResponse.redirect(new URL(finalRedirect, requestUrl.origin))
    }
  }

  // No session: the sign-in page says why (lib/new-account.ts, failedLinkPath).
  return NextResponse.redirect(new URL(failedLinkPath(requestUrl.searchParams, exchangeErrorCode), requestUrl.origin))
}
