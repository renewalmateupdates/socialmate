import { affiliateWelcomeEmail } from '@/lib/emails/affiliateEmails'
import { SUPPORT_EMAIL } from '@/lib/contact'
import { sendMail } from '@/lib/mail'
import { partnerReferralLink } from '@/lib/partners'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'

/** Sent once, when a partner finishes onboarding (finishPartnerOnboarding says `first`). Never blocks it. */
export async function sendPartnerWelcome(email: string | null | undefined, referralCode: string | null): Promise<void> {
  if (!email) return
  try {
    const { error } = await sendMail({
      from: 'SocialMate Partners <hello@socialmate.studio>',
      to: email,
      subject: "Welcome to the SocialMate Partner Program — you're active!",
      html: affiliateWelcomeEmail({ email, referralLink: partnerReferralLink(referralCode) ?? `${APP_URL}/partners/dashboard` }),
    })
    if (error) console.error('[partners] welcome email rejected:', error.message)
  } catch (err) {
    console.error('[partners] welcome email failed:', err instanceof Error ? err.message : err)
  }
}

/** So nobody has to look at the partner page to know. Never blocks them either. */
export async function tellAdminPartnerJoined(email: string | null | undefined): Promise<void> {
  try {
    const { error } = await sendMail({
      to: SUPPORT_EMAIL,
      subject: 'A partner finished signing up',
      html: `<p>${(email ?? 'Someone').replace(/[&<>"]/g, '')} agreed to the partner agreement and is active. If they were promised a code, check it is theirs on <a href="${APP_URL}/admin/coupons">the coupons page</a>.</p>`,
    })
    if (error) console.error('[partners] admin not told:', error.message)
  } catch (err) {
    console.error('[partners] admin not told:', err instanceof Error ? err.message : err)
  }
}
