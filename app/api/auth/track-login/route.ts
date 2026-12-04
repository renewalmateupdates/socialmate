import { NextResponse, after } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { isFirstPasswordSignIn, mayBeFirstPasswordSignIn } from '@/lib/new-account'
import { recordSignIn, startNewAccount } from '@/lib/sign-in'
import { getSignedInUser } from '@/lib/mfa'

// Record a password sign-in for the caller (the login page calls this; the
// 2FA path too).
//
// Login tracking lived only in app/auth/callback, which is the OAuth callback.
// A password sign-in happens client-side via signInWithPassword and never
// touches that route, so it was never counted — 58 of 73 accounts sat at
// login_count 0, including people who had obviously signed in. Anything reading
// login_count (the Power Users panel on the Command Deck, the behaviour survey
// trigger) was working from Google sign-ins only.
//
// It can also be an account's first sign-in. When the confirmation link opens
// in another browser than the signup's, the callback cannot sign the person in
// and sends them to /login (lib/new-account.ts says why). Their signup was then
// never recorded and the welcome emails never started: 12 of 34 confirmed
// email signups from Oct 15 to Nov 29, 2026. So this runs the same first
// sign-in steps as the callback when the account confirmed in the last day and
// never got them (user_settings.welcome_email_sent).
//
// The caller's own session identifies them; there is no user id in the body, so
// this cannot be used to inflate someone else's count. The bookkeeping runs in
// after(), as in the callback; the only waits are the session check and, for a
// new account, one read of the welcome flag.
export async function POST() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {}, // read-only: this route never rotates the session
      },
    },
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ ok: false }, { status: 401 })

  const admin = getSupabaseAdmin()

  // Only an account that confirmed in the last day can be on its first
  // sign-in, so a returning one skips the read.
  let isNewAccount = false
  if (mayBeFirstPasswordSignIn(user)) {
    const { data: settings, error } = await admin
      .from('user_settings')
      .select('welcome_email_sent')
      .eq('user_id', user.id)
      .maybeSingle()
    if (error) console.warn('[track-login] welcome flag read failed:', error.message)
    else isNewAccount = isFirstPasswordSignIn(user, settings?.welcome_email_sent === true)
  }

  // Cookies go out with this response, so they change here, never in after().
  const attribution = isNewAccount ? startNewAccount(cookieStore, user) : {}

  // The login count, and for a new account the signup, the welcome emails, the
  // newsletter choice and the source (lib/sign-in.ts). A referral is credited
  // only by the callback, as before.
  after(() => recordSignIn(admin, user, { isNewAccount, attribution }))

  return NextResponse.json({ ok: true, ...(isNewAccount && { newAccount: true }) })
}
