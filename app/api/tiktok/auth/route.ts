export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { newOAuthState } from '@/lib/client-connect'

export async function GET(request: Request) {
  const clientKey = process.env.TIKTOK_CLIENT_KEY!
  const appUrl    = process.env.NEXT_PUBLIC_APP_URL!

  const state = newOAuthState(request)
  const cookieStore = await cookies()
  cookieStore.set('tiktok_oauth_state', state, {
    httpOnly: true,
    secure:   true,
    sameSite: 'lax',
    // 30 minutes. disable_auto_auth forces TikTok's login screen (password, 2FA, captcha,
    // or a hop to the TikTok app), which can outlast 5 minutes. From Sep 10, 4 of 19 users
    // who tried to connect failed with invalid_state; 0 of 5 did before.
    maxAge:   1800,
    path:     '/',
  })

  const params = new URLSearchParams({
    client_key:    clientKey,
    scope:         'user.info.basic,video.publish,video.upload',
    response_type: 'code',
    redirect_uri:  `${appUrl}/api/tiktok/callback`,
    state,
    // Without this, TikTok skips the authorization page entirely for a
    // browser session that's already logged into TikTok and has previously
    // approved this app -- it silently re-auths and redirects straight back.
    // That's the right default for a returning user reconnecting, but it also
    // means a disconnect-then-reconnect never actually shows the consent
    // screen, which both looks broken to a user who expects to pick an
    // account and undermines a demo video meant to show TikTok's own consent
    // screen for the content sharing audit.
    disable_auto_auth: '1',
  })

  return NextResponse.redirect(
    `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`
  )
}
