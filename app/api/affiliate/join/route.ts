export const dynamic = 'force-dynamic'
import { createClient } from '@supabase/supabase-js'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { sendMail } from '@/lib/mail'
import { typed, typedLine } from '@/lib/open-forms'
import { getSignedInUser } from '@/lib/mfa'

function audienceSizeQualifies(size: string | null | undefined): boolean {
  if (!size) return false
  const disqualified = ['Under 500']
  return !disqualified.includes(size)
}

function getAdminSupabase() {
  return createClient<any>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(req: Request) {
  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const adminSupabase = getAdminSupabase()

  // No paid-plan requirement. /affiliates promises "it's not required. We
  // approve applications based on your audience fit and content, not whether
  // you're a paying customer", and partners who sign up through /partners
  // have no plan at all. This route used to refuse every one of them.

  // Check if already applied
  const { data: existing } = await adminSupabase
    .from('affiliates')
    .select('id, status, can_reapply_at')
    .eq('user_id', user.id)
    .maybeSingle()

  if (existing) {
    if (existing.status !== 'rejected') {
      return NextResponse.json(
        { error: 'You have already submitted an application.', status: existing.status },
        { status: 409 }
      )
    }
    // Rejected — check cooldown
    if (existing.can_reapply_at && new Date(existing.can_reapply_at) > new Date()) {
      return NextResponse.json(
        { error: `You can reapply after ${new Date(existing.can_reapply_at).toLocaleDateString()}.`, can_reapply_at: existing.can_reapply_at },
        { status: 409 }
      )
    }
    // Cooldown passed — delete old record so they can reapply fresh
    await adminSupabase.from('affiliates').delete().eq('id', existing.id)
  }

  const body = await req.json()
  const {
    full_name, website_url, social_handles, content_type,
    platforms, audience_size, monthly_reach, engagement_rate,
    promotion_plan, why_good_fit,
  } = body

  if (!full_name || !promotion_plan || !why_good_fit) {
    return NextResponse.json(
      { error: 'Please fill out all required fields.' },
      { status: 400 }
    )
  }

  // Determine if application meets minimum requirements
  const hasPresence = !!(website_url?.trim() || social_handles?.trim())
  const hasAudience = audienceSizeQualifies(audience_size)
  const hasDetailedPlan = promotion_plan.trim().length >= 100
  const hasDetailedFit  = why_good_fit.trim().length >= 50
  const meets_minimum = hasPresence && hasAudience && hasDetailedPlan && hasDetailedFit

  const { error } = await adminSupabase
    .from('affiliates')
    .insert({
      user_id: user.id,
      status: 'pending_review',
      full_name,
      website_url:     website_url || null,
      social_handles:  social_handles || null,
      content_type:    content_type || null,
      platforms:       platforms || [],
      audience_size:   audience_size || null,
      monthly_reach:   monthly_reach || null,
      engagement_rate: engagement_rate || null,
      promotion_plan,
      why_good_fit,
      meets_minimum,
      applied_at: new Date().toISOString(),
    })

  if (error) {
    console.error('Affiliate apply error:', error)
    return NextResponse.json({ error: 'Failed to submit application.' }, { status: 500 })
  }

  // Every application, with what it lacks said in the subject. One below the
  // minimum used to arrive without a word, so nobody knew to look at it.
  const say = (value: unknown, max = 300) => typed(value, max).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!) || 'N/A'
  await sendMail({
    to: process.env.ADMIN_EMAIL || 'socialmatehq@gmail.com',
    subject: `New partner application: ${typedLine(full_name, 80)}${meets_minimum ? '' : ' (below the minimum)'}`,
    html: `
      <p><strong>${say(full_name)}</strong> applied to the partner program${meets_minimum ? '' : ', below the minimum requirements'}.</p>
      <p><strong>Presence:</strong> ${say(website_url || social_handles)}</p>
      <p><strong>Audience:</strong> ${say(audience_size)} · Reach: ${say(monthly_reach)} · Engagement: ${say(engagement_rate)}</p>
      <p><strong>Content type:</strong> ${say(content_type)}</p>
      <p><strong>Promotion plan:</strong> ${say(promotion_plan, 2000)}</p>
      <p><strong>Why a good fit:</strong> ${say(why_good_fit, 2000)}</p>
      <p><a href="${process.env.NEXT_PUBLIC_APP_URL || 'https://socialmate.studio'}/admin/affiliates">Review it</a></p>
    `,
  }).catch(err => console.error('[affiliate/join] application saved, admin not told:', err instanceof Error ? err.message : err))

  return NextResponse.json({ success: true })
}