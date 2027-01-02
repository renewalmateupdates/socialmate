import { PAYOUT_HOLD_DAYS, REFUND_NOTE } from '@/lib/partner-payouts'

/** What a partner agrees to. Shown at sign-up and on /partners/agreement, which anyone can open to review it first. */
export const PARTNER_AGREEMENT = `
SOCIALMATE AFFILIATE PARTNER AGREEMENT
Effective: ${new Date().getFullYear()} · Gilgamesh Enterprise LLC

1. PROGRAM OVERVIEW
The SocialMate Affiliate Program ("Program") allows approved partners ("Affiliate") to earn commissions by referring paying customers to SocialMate.

2. COMMISSION RATES
• Subscriptions: 30% recurring base commission; 40% when Affiliate maintains 100+ active referrals
• Credit packs: 10% one-time commission on Starter and Popular packs, 15% on Pro and Max packs
• Commission is calculated on each payment your referral makes, excluding sales tax, whether they came through your link or your code
• ${REFUND_NOTE}

3. PROMO CODES
SocialMate may issue an Affiliate one or more discount codes tied to the Affiliate's account. Affiliates may not use their own codes or referral link for personal purchases.

4. PAYOUT RULES
• Each commission is held for ${PAYOUT_HOLD_DAYS} days from the date of the payment
• After the hold, Affiliates may request a payout from the partner dashboard. SocialMate reviews each request and sends the money by hand
• When a referred customer cancels, commissions on payments they already made stay, and no new ones are earned
• Minimum payout balance: $25.00
• SocialMate reserves the right to withhold payouts pending investigation of fraudulent activity

5. TAX WITHHOLDING (W-9 REQUIREMENT)
• U.S. Affiliates submit a W-9 form once their total commissions reach $600. Affiliates outside the U.S. may be asked for a W-8BEN
• Payouts are held from that point until we have the form
• SocialMate will notify Affiliates via email at day 1, 14, 30, 45, 55, and 59 after withholding threshold is reached
• W-9 forms must be submitted within 60 days of the withholding notification
• If a W-9 is not submitted within the 60-day window, withheld funds may be forfeited. Forfeited funds are distributed as follows: 75% to SM-Give (SocialMate's charitable initiative) and 25% to Gilgamesh Enterprise LLC
• This policy is non-negotiable and Affiliates agree to this by accepting the Program

6. PROHIBITED CONDUCT
Affiliates may not: engage in spam, misleading advertising, cookie stuffing, trademark bidding, self-referrals, incentivized clicks, or any fraudulent activity. Violations result in immediate termination and forfeiture of all pending commissions.

7. TERMINATION
SocialMate may suspend or terminate any Affiliate account at any time for violations of this Agreement. Pending commissions for legitimate conversions will be paid after the hold period unless fraud is suspected.

8. LIMITATION OF LIABILITY
SocialMate's total liability to any Affiliate shall not exceed the commissions earned in the prior 30 days.

9. GOVERNING LAW
This Agreement is governed by the laws of the State of Wyoming. Any disputes shall be resolved by binding arbitration.

By accepting this Agreement, you confirm you have read, understood, and agree to all terms above.
`
