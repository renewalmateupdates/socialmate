import { SUPPORT_EMAIL, SUPPORT_MAILTO } from '@/lib/contact'
import { PAYOUT_NOTE, REFUND_NOTE } from '@/lib/partner-payouts'
// ─── Shared styles ───────────────────────────────────────────────────────────

const BASE = `
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  max-width: 560px;
  margin: 0 auto;
  padding: 0;
  background: #0a0a0a;
  color: #f1f1f1;
`

const HEADER_HTML = `
  <div style="background: linear-gradient(135deg, #F59E0B, #7C3AED); padding: 24px 32px; border-radius: 12px 12px 0 0;">
    <div style="display: flex; align-items: center; gap: 10px;">
      <div style="width: 32px; height: 32px; background: rgba(255,255,255,0.2); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 14px; color: #fff;">S</div>
      <span style="font-size: 16px; font-weight: 800; color: #fff; letter-spacing: -0.02em;">SocialMate Studio</span>
      <span style="font-size: 10px; color: rgba(255,255,255,0.7); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin-left: 4px;">Partners</span>
    </div>
  </div>
`

function wrapper(content: string) {
  return `
    <div style="${BASE}">
      <div style="background: #111; border-radius: 12px; overflow: hidden; border: 1px solid #222;">
        ${HEADER_HTML}
        <div style="padding: 32px;">
          ${content}
        </div>
        <div style="border-top: 1px solid #222; padding: 20px 32px; text-align: center;">
          <p style="font-size: 11px; color: #374151; margin: 0;">
            © ${new Date().getFullYear()} Gilgamesh Enterprise LLC · SocialMate Partner Program ·
            <a href="${SUPPORT_MAILTO}" style="color: #6b7280; text-decoration: none;">${SUPPORT_EMAIL}</a>
          </p>
        </div>
      </div>
    </div>
  `
}

function heading(text: string) {
  return `<h2 style="font-size: 20px; font-weight: 800; color: #f1f1f1; margin: 0 0 12px; letter-spacing: -0.02em;">${text}</h2>`
}

function p(text: string) {
  return `<p style="font-size: 14px; color: #9ca3af; line-height: 1.7; margin: 0 0 16px;">${text}</p>`
}

function btn(url: string, label: string) {
  return `
    <a href="${url}" style="display: inline-block; padding: 13px 28px; border-radius: 10px; background: linear-gradient(135deg, #F59E0B, #7C3AED); color: #fff; font-size: 14px; font-weight: 700; text-decoration: none; letter-spacing: -0.01em;">
      ${label}
    </a>
  `
}

function card(content: string, style = '') {
  return `
    <div style="background: #0a0a0a; border: 1px solid #222; border-radius: 10px; padding: 18px 20px; margin: 16px 0; ${style}">
      ${content}
    </div>
  `
}

// ─── 1. Invite email ──────────────────────────────────────────────────────────

export function affiliateInviteEmail({
  email,
  acceptUrl,
  declineUrl,
  expiresAt,
}: {
  email: string
  acceptUrl: string
  declineUrl: string
  expiresAt: string
}) {
  const expiry = new Date(expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

  return wrapper(`
    ${heading("You're invited to the SocialMate Partner Program")}
    ${p(`Hi there, you've been personally selected to join the SocialMate Affiliate Partner Program. Earn 30–40% recurring commissions on every subscriber you refer.`)}
    ${card(`
      <div style="font-size: 12px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 12px;">Partner benefits</div>
      <div style="font-size: 13px; color: #d1d5db; line-height: 2;">
        💰 &nbsp;30% recurring commission on subscriptions<br/>
        🚀 &nbsp;40% when you hit 100+ active referrals<br/>
        🎟️ &nbsp;Unique promo codes for your audience (20% & 15% off)<br/>
        💳 &nbsp;Every commission recorded from the first payment<br/>
        📊 &nbsp;Real-time dashboard with conversion tracking
      </div>
    `)}
    <div style="margin: 24px 0;">
      ${btn(acceptUrl, 'Accept Invitation →')}
      <a href="${declineUrl}" style="display: inline-block; margin-left: 12px; padding: 13px 20px; border-radius: 10px; border: 1px solid #333; color: #6b7280; font-size: 13px; font-weight: 600; text-decoration: none;">
        No thanks
      </a>
    </div>
    ${p(`This invite expires on <strong style="color: #F59E0B;">${expiry}</strong>. If you did not expect this email, you can safely ignore it.`)}
  `)
}

// ─── 2. Accept confirmation ───────────────────────────────────────────────────

export function affiliateWelcomeEmail({
  email,
  referralLink,
}: {
  email: string
  referralLink: string
}) {
  return wrapper(`
    ${heading("Welcome to the SocialMate Partner Program! 🎉")}
    ${p(`You're officially an affiliate partner. Your account is active and you're ready to start earning 30% recurring commission on every subscription you refer.`)}
    ${card(`
      <div style="font-size: 11px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 8px;">Your Referral Link</div>
      <div style="font-family: monospace; font-size: 14px; color: #F59E0B; word-break: break-all;">${referralLink}</div>
    `)}
    ${card(`
      <div style="font-size: 12px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 10px;">Quick reminders</div>
      <div style="font-size: 13px; color: #9ca3af; line-height: 1.9;">
        ⏳ &nbsp;${PAYOUT_NOTE}<br/>
        💵 &nbsp;${REFUND_NOTE}<br/>
        📋 &nbsp;US partners send a W-9 at $600 in commissions (we'll email you)<br/>
        📈 &nbsp;Hit 100 referrals to unlock <strong style="color: #F59E0B;">40% commission</strong>
      </div>
    `)}
    <div style="margin-top: 24px;">
      ${btn('https://socialmate.studio/partners/dashboard', 'Go to Dashboard →')}
    </div>
  `)
}

// ─── 3. Decline "bummer" email ────────────────────────────────────────────────

export function affiliateDeclineBummerEmail({ email }: { email: string }) {
  return wrapper(`
    ${heading("No worries — door's always open 🤝")}
    ${p(`You declined the SocialMate Partner Program invite — totally understood! Life gets busy.`)}
    ${p(`If you ever change your mind, just reply to this email or reach out at <a href="${SUPPORT_MAILTO}" style="color: #F59E0B; text-decoration: none;">${SUPPORT_EMAIL}</a> and we'll get you set up.`)}
    ${p(`In the meantime, you can still use SocialMate for free to schedule posts, manage your social channels, and use the AI content tools.`)}
    <div style="margin-top: 24px;">
      ${btn('https://socialmate.studio', 'Check out SocialMate →')}
    </div>
  `)
}

// ─── 4. W-9 alert emails (days 1, 14, 30, 45, 55, 59) ───────────────────────

export function w9AlertEmail({
  email,
  dayNumber,
  deadlineDate,
  withheldAmountCents,
}: {
  email: string
  dayNumber: number
  deadlineDate: string
  withheldAmountCents: number
}) {
  const deadline    = new Date(deadlineDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  const amount      = `$${(withheldAmountCents / 100).toFixed(2)}`
  const daysLeft    = 60 - dayNumber
  const isUrgent    = dayNumber >= 45
  const isCritical  = dayNumber >= 55

  const urgencyColor = isCritical ? '#ef4444' : isUrgent ? '#f97316' : '#F59E0B'
  const subjectEmoji = isCritical ? '🚨' : isUrgent ? '⚠️' : '📋'

  return wrapper(`
    ${heading(`${subjectEmoji} W-9 Required — Day ${dayNumber} of 60`)}
    ${p(`Your lifetime earnings from the SocialMate Partner Program have reached $600, so we need a W-9 from you before the next payout. If you're outside the US, reply to this email and we'll tell you what to send instead.`)}
    ${card(`
      <div style="font-size: 12px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 12px;">Withholding Details</div>
      <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #222;">
        <span style="font-size: 13px; color: #9ca3af;">Amount withheld</span>
        <span style="font-size: 13px; font-weight: 700; color: #F59E0B;">${amount}</span>
      </div>
      <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #222;">
        <span style="font-size: 13px; color: #9ca3af;">Deadline</span>
        <span style="font-size: 13px; font-weight: 700; color: ${urgencyColor};">${deadline}</span>
      </div>
      <div style="display: flex; justify-content: space-between; padding: 8px 0;">
        <span style="font-size: 13px; color: #9ca3af;">Days remaining</span>
        <span style="font-size: 13px; font-weight: 700; color: ${urgencyColor};">${daysLeft} days</span>
      </div>
    `)}
    ${isCritical ? `
      <div style="background: rgba(239,68,68,0.08); border: 1px solid rgba(239,68,68,0.3); border-radius: 10px; padding: 16px 18px; margin: 16px 0;">
        <p style="font-size: 13px; color: #f87171; font-weight: 700; margin: 0 0 6px;">URGENT: ${daysLeft} days remaining</p>
        <p style="font-size: 13px; color: #9ca3af; margin: 0; line-height: 1.6;">If your W-9 is not submitted by the deadline, the money being held (${amount}) may be forfeited under the Affiliate Agreement: 75% to SM-Give and 25% to Gilgamesh Enterprise LLC. Reply to this email if you need more time.</p>
      </div>
    ` : ''}
    ${p(`Submit your W-9 in your partner dashboard to release your withheld earnings.`)}
    <div style="margin-top: 24px;">
      ${btn('https://socialmate.studio/partners/dashboard#w9-section', 'Submit W-9 Now →')}
    </div>
  `)
}

// ─── 5. W-9 submitted confirmation ───────────────────────────────────────────

export function w9SubmittedEmail({ email }: { email: string }) {
  return wrapper(`
    ${heading('W-9 received — you\'re all clear ✅')}
    ${p(`We've received your W-9 form. There's nothing else you need to send for it.`)}
    ${p(`If you have any questions about your earnings or payout status, check your partner dashboard or reply to this email.`)}
    <div style="margin-top: 24px;">
      ${btn('https://socialmate.studio/partners/dashboard', 'View Dashboard →')}
    </div>
  `)
}

// ─── 6. Payout requested confirmation ────────────────────────────────────────

export function payoutConfirmationEmail({
  email,
  amountCents,
  payoutId,
}: {
  email: string
  amountCents: number
  payoutId: string
}) {
  const amount = `$${(amountCents / 100).toFixed(2)}`
  return wrapper(`
    ${heading('Payout request received')}
    ${p(`We've received your payout request for <strong style="color: #F59E0B;">${amount}</strong>. Your request is in the queue and will be reviewed within 1–2 business days.`)}
    ${card(`
      <div style="font-size: 11px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px;">Request ID</div>
      <div style="font-family: monospace; font-size: 12px; color: #6b7280;">${payoutId}</div>
    `)}
    ${p(`You'll get one email when it's approved, and another when the money is sent.`)}
    <div style="margin-top: 20px;">
      ${btn('https://socialmate.studio/partners/dashboard', 'View Payout Status →')}
    </div>
  `)
}

// ─── 8. Payout sent ───────────────────────────────────────────────────────────

/** Only after the transfer is recorded: this is the one that says the money moved. */
export function payoutSentEmail({ amountCents, reference }: { amountCents: number; reference: string }) {
  const amount = `$${(amountCents / 100).toFixed(2)}`
  return wrapper(`
    ${heading('Payout sent')}
    ${p(`We sent your payout of <strong style="color: #22c55e;">${amount}</strong>. Your bank decides how long it takes to show up.`)}
    ${card(`
      <div style="font-size: 11px; font-weight: 700; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px;">Reference</div>
      <div style="font-family: monospace; font-size: 12px; color: #6b7280;">${reference.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)}</div>
    `)}
    ${p(`If it hasn't arrived in a week, reply to this email with the reference.`)}
    <div style="margin-top: 20px;">
      ${btn('https://socialmate.studio/partners/dashboard', 'View Dashboard →')}
    </div>
  `)
}

// ─── 7. Payout approved ───────────────────────────────────────────────────────

export function payoutApprovedEmail({
  email,
  amountCents,
}: {
  email: string
  amountCents: number
}) {
  const amount = `$${(amountCents / 100).toFixed(2)}`
  return wrapper(`
    ${heading('Payout approved')}
    ${p(`Your payout of <strong style="color: #22c55e;">${amount}</strong> is approved. Sending the money is the next step, and we'll email you again when it's done.`)}
    <div style="margin-top: 20px;">
      ${btn('https://socialmate.studio/partners/dashboard', 'View Dashboard →')}
    </div>
  `)
}
