export const dynamic = 'force-dynamic'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse, after } from 'next/server'
import { finishLinkSignIn } from '@/lib/sign-in'
import { parseGoogleSignInBody } from '@/lib/google-id'

// Google sign-in through Google Identity Services (lib/google-id.ts). The page
// sends Google's ID token and the raw nonce; Supabase checks both, and the
// session cookies go out with this answer. Then the same first-sign-in steps as
// /auth/callback, so a new account is recorded and welcomed the same way.
export async function POST(request: Request) {
  const parsed = parseGoogleSignInBody(await request.json().catch(() => null))
  if (!parsed) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        },
      },
    }
  )

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: parsed.credential,
    nonce: parsed.nonce,
  })
  if (error || !data.user) {
    console.warn('[auth/google] id token sign-in failed:', error?.code ?? '', error?.message ?? 'no user')
    return NextResponse.json({ error: 'Google sign-in did not go through. Try again.' }, { status: 401 })
  }

  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const next = await finishLinkSignIn({
    admin,
    cookieStore,
    user: data.user,
    redirect: parsed.redirect,
    later: after,
  })
  return NextResponse.json({ next })
}
