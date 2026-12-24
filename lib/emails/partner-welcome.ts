import { affiliateWelcomeEmail } from '@/lib/emails/affiliateEmails'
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
