export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { FINAL_SALE_CHECKOUT_TEXT } from '@/lib/refund-policy'
import { getSignedInUser } from '@/lib/mfa'

const VALID_CREDIT_PRICE_IDS = new Set([
  'price_1TFMI47OMwDowUuUhTrbe3oq', // Starter  100cr
  'price_1TFMI77OMwDowUuU0wDZWcCL', // Popular  300cr
  'price_1TFMIA7OMwDowUuUwI3SEGCR', // Pro Pack 750cr
  'price_1TFMID7OMwDowUuU2sQgbIx9', // Max Pack 2000cr
])

export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { priceId } = await req.json()

  if (!priceId || !VALID_CREDIT_PRICE_IDS.has(priceId)) {
    return NextResponse.json({ error: 'Invalid price ID' }, { status: 400 })
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    customer_email: user.email,
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: {
      user_id: user.id,
      type: 'credit_pack',
      price_id: priceId,
    },
    automatic_tax: { enabled: true },
    allow_promotion_codes: true,
    custom_text: FINAL_SALE_CHECKOUT_TEXT,
    success_url: `${appUrl}/settings?tab=Plan&credits=purchased`,
    cancel_url: `${appUrl}/settings?tab=Plan`,
  })

  return NextResponse.json({ url: session.url })
}