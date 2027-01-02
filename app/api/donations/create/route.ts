export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getStripe } from '@/lib/stripe'

/** What the story page says it takes. */
const MOST = 2500

/**
 * "Support SocialMate" on the story page. `type: support` is how half of it finds
 * its way to SM-Give (lib/money-check.ts); it had no name until Jan 1, 2027, so
 * none of it was ever booked.
 */
export async function POST(req: NextRequest) {
  try {
    const amount = Number((await req.json().catch(() => ({}))).amount)
    if (!Number.isFinite(amount) || amount < 1 || amount > MOST) {
      return NextResponse.json({ error: `Choose an amount from $1 to $${MOST.toLocaleString('en-US')}.` }, { status: 400 })
    }

    const session = await getStripe().checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: Math.round(amount * 100),
            product_data: {
              name: 'Support SocialMate ❤️',
              description: 'A voluntary contribution to support the mission. Thank you.',
            },
          },
        },
      ],
      metadata: { type: 'support' },
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/story?donated=true`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/story`,
    })

    return NextResponse.json({ url: session.url })
  } catch (err) {
    console.error('Donation error:', err)
    return NextResponse.json({ error: 'Failed to create session' }, { status: 500 })
  }
}
