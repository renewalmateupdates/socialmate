export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { stripe } from '@/lib/stripe'
import { getSignedInUser } from '@/lib/mfa'
import { FINAL_SALE_CHECKOUT_TEXT } from '@/lib/refund-policy'
import {
  VIDEO_EDIT_PACK, VIDEO_EDIT_PACK_PRICE, VIDEO_EDIT_PACK_TYPE, VIDEO_EDIT_PLAN, VIDEO_EDIT_PRICE, VIDEO_EDIT_SUB_TYPE,
} from '@/lib/video-edit'
import { PLAN_PRICES, PLAN_VIDEO_EDITS } from '@/lib/plan'
import { editorCustomer, editorStatus } from '@/lib/video-edit-server'

// The AI Video Editor add-on (lib/video-edit.ts): where the creator stands,
// checkout for the monthly add-on or a top-up, and the billing portal to
// cancel. Stripe holds who paid; nothing here writes a payment record.

async function signedInUser() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  return user
}

const OFFER = {
  pro:       { edits: PLAN_VIDEO_EDITS.pro, price: `$${PLAN_PRICES.pro.monthly}` },
  monthly:   { edits: VIDEO_EDIT_PLAN.editsPerMonth, price: VIDEO_EDIT_PRICE },
  pack:      { edits: VIDEO_EDIT_PACK.edits, price: VIDEO_EDIT_PACK_PRICE },
}

export async function GET() {
  const user = await signedInUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const status = await editorStatus(getSupabaseAdmin(), user.id, user.email)
    return NextResponse.json({ ...status, offer: OFFER })
  } catch (err) {
    console.error('[video-edit] status failed:', err)
    return NextResponse.json({ error: 'Could not read your AI edits. Try again in a minute.', offer: OFFER }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const user = await signedInUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => null) as { kind?: unknown } | null
  const kind = body?.kind
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'
  const back = `${appUrl}/create`
  const meta = { user_id: user.id }

  try {
    if (kind === 'manage') {
      const customer = await editorCustomer(user.id)
      if (!customer) return NextResponse.json({ error: 'No active AI Video Editor subscription to manage.' }, { status: 404 })
      const portal = await stripe.billingPortal.sessions.create({ customer, return_url: back })
      return NextResponse.json({ url: portal.url })
    }

    if (kind === 'monthly') {
      const status = await editorStatus(getSupabaseAdmin(), user.id, user.email)
      if (status.subscribed) return NextResponse.json({ error: 'You already have the AI Video Editor.' }, { status: 409 })
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{
          quantity: 1,
          price_data: {
            currency:    'usd',
            unit_amount: VIDEO_EDIT_PLAN.priceCents,
            recurring:   { interval: 'month' },
            product_data: { name: `AI Video Editor: ${VIDEO_EDIT_PLAN.editsPerMonth} AI edits a month` },
          },
        }],
        client_reference_id: user.id,
        ...(user.email && { customer_email: user.email }),
        subscription_data: { metadata: { ...meta, type: VIDEO_EDIT_SUB_TYPE } },
        metadata: { ...meta, type: VIDEO_EDIT_SUB_TYPE },
        success_url: `${back}?editor=subscribed`,
        cancel_url:  back,
      })
      if (!session.url) throw new Error('Stripe returned no checkout URL')
      return NextResponse.json({ url: session.url })
    }

    if (kind === 'pack') {
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: [{
          quantity: 1,
          price_data: {
            currency:    'usd',
            unit_amount: VIDEO_EDIT_PACK.priceCents,
            product_data: {
              name:        `AI Video Editor top-up: ${VIDEO_EDIT_PACK.edits} AI edits`,
              description: 'One-time. Used after your monthly AI edits. Never expires.',
            },
          },
        }],
        custom_text:         FINAL_SALE_CHECKOUT_TEXT,
        client_reference_id: user.id,
        ...(user.email && { customer_email: user.email }),
        payment_intent_data: { metadata: { ...meta, type: VIDEO_EDIT_PACK_TYPE } },
        metadata: { ...meta, type: VIDEO_EDIT_PACK_TYPE },
        success_url: `${back}?editor=topup`,
        cancel_url:  back,
      })
      if (!session.url) throw new Error('Stripe returned no checkout URL')
      return NextResponse.json({ url: session.url })
    }

    return NextResponse.json({ error: 'Unknown request.' }, { status: 400 })
  } catch (err) {
    console.error('[video-edit] checkout failed:', err)
    return NextResponse.json({ error: 'Could not open checkout. Try again in a minute.' }, { status: 500 })
  }
}
