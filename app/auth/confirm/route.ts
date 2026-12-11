export const dynamic = 'force-dynamic'
import { createServerClient } from '@supabase/ssr'
import { failedLinkPath, linkOtpType, linkRedirect } from '@/lib/new-account'
import { finishLinkSignIn } from '@/lib/sign-in'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse, after } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Where Supabase's email links land once its templates point here:
 *
 *   https://socialmate.studio/auth/confirm?token_hash={{ .TokenHash }}&type=email&redirect_to={{ .RedirectTo }}
 *
 * for a signup confirmation or a magic link, and `type=recovery` for a
 * password reset.
 *
 * Supabase's default link ({{ .ConfirmationURL }}) ends at app/auth/callback
 * with a code that only the browser the signup started in can exchange. From
 * Oct 15 to Nov 29, 2026, 12 of 34 confirmed email signups opened it somewhere
 * else (the mail app's browser, ChatGPT's in-app browser, another device) and
 * landed on /login instead of their new account. A token hash is checked here,
 * on the server, so the link signs the person in on whatever browser opens it.
 * Then the same steps as the callback run (finishLinkSignIn, lib/sign-in.ts).
 *
 * Emails already sent with the old link still go to the callback, which keeps
 * working.
 */
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const tokenHash = requestUrl.searchParams.get('token_hash')
  const type = linkOtpType(requestUrl.searchParams.get('type'))

  if (tokenHash && type) {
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

    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    // otp_expired covers a used link too: a second click, or a mail scanner
    // that opened it first. The sign-in page says so (failedLinkPath).
    if (error) console.warn('[auth/confirm] link check failed:', error.code ?? '', error.message)

    const user = data.session ? data.user : null
    if (user) {
      // A password reset: /reset-password asks for the new password and
      // finds this session.
      if (type === 'recovery') return NextResponse.redirect(new URL('/reset-password', requestUrl.origin))

      const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      )
      const next = await finishLinkSignIn({
        admin,
        cookieStore,
        user,
        redirect: linkRedirect(requestUrl.searchParams),
        later: after,
      })
      return NextResponse.redirect(new URL(next, requestUrl.origin))
    }
  }

  // No session: the sign-in page says why (lib/new-account.ts, failedLinkPath).
  return NextResponse.redirect(new URL(failedLinkPath(requestUrl.searchParams), requestUrl.origin))
}
