import { NextRequest, NextResponse } from 'next/server'
import { ANDROID_TESTERS_GROUP, PLAY_STORE_OPT_IN } from '@/lib/android-beta'
import { sendMail } from '@/lib/mail'
import { FORM_FULL, formRoom, typedEmail } from '@/lib/open-forms'
import { getSupabaseAdmin } from '@/lib/supabase-admin'

/**
 * Someone asking to test the Android app. The page shows both steps itself, so
 * the email is a copy to keep: one per address, and only a few a day in all
 * (lib/open-forms.ts). The answer is the same whether or not the address was
 * already on the list.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const email = typedEmail(body?.email)
  if (!email) return NextResponse.json({ error: 'Valid email required' }, { status: 400 })

  const db = getSupabaseAdmin()
  const room = await formRoom(db, 'beta_testers')
  if (!room.save) return NextResponse.json({ error: FORM_FULL }, { status: 429 })

  // Only a new row comes back, so an address already here is not mailed again.
  const { data: added, error } = await db
    .from('beta_testers')
    .upsert({ email }, { onConflict: 'email', ignoreDuplicates: true })
    .select('id')
  if (error) {
    console.error('[beta/join] save failed:', error.message)
    return NextResponse.json({ error: 'Could not save. Try again.' }, { status: 500 })
  }

  if (added?.length && room.email) {
    try {
      const { error: mailError } = await sendMail({
        from: 'Joshua @ SocialMate <hello@socialmate.studio>',
        to: email,
        subject: 'Your SocialMate Android beta links',
        html: betaEmail(),
      })
      if (mailError) console.error('[beta/join] email rejected:', mailError.message)
    } catch (err) {
      console.error('[beta/join] email failed:', err instanceof Error ? err.message : err)
    }
  }

  return NextResponse.json({ ok: true })
}

const button = (href: string, label: string) =>
  `<a href="${href}" style="display: block; background: #fbbf24; color: #000; text-decoration: none; font-weight: 800; font-size: 15px; padding: 14px 20px; border-radius: 10px; text-align: center; margin: 0 0 18px;">${label}</a>`

function betaEmail(): string {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 560px; margin: 0 auto; background: #0f0f0f; color: #f0f0f0; border-radius: 16px; overflow: hidden;">
      <div style="background: #1a1a1a; padding: 32px 32px 24px; border-bottom: 1px solid #2a2a2a;">
        <img src="https://socialmate.studio/logo.png" alt="SocialMate" style="width: 40px; height: 40px; border-radius: 10px; margin-bottom: 16px;" />
        <h1 style="font-size: 22px; font-weight: 800; margin: 0 0 8px; color: #ffffff;">Two steps and the app is yours</h1>
        <p style="font-size: 14px; color: #999; margin: 0;">Thanks for helping test SocialMate on Android. Use the same Google account for both steps.</p>
      </div>
      <div style="padding: 28px 32px;">
        <p style="font-size: 13px; font-weight: 700; margin: 0 0 8px;">1. Join the testers group</p>
        ${button(ANDROID_TESTERS_GROUP, 'Join the testers group →')}
        <p style="font-size: 13px; font-weight: 700; margin: 0 0 8px;">2. Then become a tester on Google Play</p>
        ${button(PLAY_STORE_OPT_IN, 'Become a tester on Google Play →')}
        <p style="font-size: 13px; color: #aaa; line-height: 1.7; margin: 0 0 24px;">
          If step 2 says the app isn't available, the group hasn't caught up yet. Give it a few minutes and open the link again. After that, SocialMate shows up in your Play Store within a few hours.
        </p>
        <div style="background: #1a2a1a; border: 1px solid #2a4a2a; border-radius: 12px; padding: 16px; margin-bottom: 24px;">
          <p style="font-size: 13px; font-weight: 700; color: #4ade80; margin: 0 0 6px;">100 bonus AI credits</p>
          <p style="font-size: 12px; color: #86efac; margin: 0;">Beta testers get 100 bonus AI credits when SocialMate ships to Google Play production. We add them by hand to the account with this email address.</p>
        </div>
        <p style="font-size: 13px; color: #aaa; line-height: 1.7; margin: 0;">
          I'm Joshua. I built SocialMate solo, nights and weekends, and every tester gets it one step closer to launch. Reply to this email with anything you notice. It reaches me.
        </p>
      </div>
      <div style="padding: 20px 32px; border-top: 1px solid #2a2a2a; text-align: center;">
        <p style="font-size: 11px; color: #777; margin: 0;">SocialMate · <a href="https://socialmate.studio" style="color: #777;">socialmate.studio</a></p>
      </div>
    </div>`
}
