export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSignedInUser } from '@/lib/mfa'
import { requireAdmin } from '@/lib/admin-auth'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { loadAccountFacts, selectAll, oldestFirst } from '@/lib/admin-metrics'
import {
  GROWTH_KPIS, growthCampaign, parseGrowthPartners, partnerForEmail, summarizeGrowth, trialIsOpen, type GrowthPartner,
} from '@/lib/growth-partners'

/**
 * A growth partner's numbers: signups that came through their tracked links,
 * and how many of those connected an account and posted. Counts only; no
 * email or name of anyone who signed up ever leaves this route.
 */
export async function GET() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll() { return cookieStore.getAll() }, setAll() {} } },
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })

  const partners = parseGrowthPartners(process.env.GROWTH_PARTNERS)
  const admin = await requireAdmin()
  const found = partnerForEmail(partners, user.email)
  const mine = trialIsOpen(found) ? found : null
  const visible: GrowthPartner[] = admin ? partners : mine ? [mine] : []
  if (!admin && !mine) return NextResponse.json({ error: found ? 'This trial has ended. Thank you for the work you put in.' : 'This page is for growth partners.' }, { status: 403 })

  const db = getSupabaseAdmin()
  type SettingsRow = { user_id: string; signup_source: string | null; signup_campaign: string | null }
  let rows: SettingsRow[] = []
  let facts
  try {
    const campaigns = visible.map(p => growthCampaign(p.code))
    ;[rows, facts] = await Promise.all([
      campaigns.length
        ? selectAll<SettingsRow>('user_settings', () => oldestFirst(db
            .from('user_settings')
            .select('user_id, signup_source, signup_campaign')
            .in('signup_campaign', campaigns)))
        : Promise.resolve([] as SettingsRow[]),
      loadAccountFacts(db),
    ])
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    console.error('[growth] read failed:', message)
    return NextResponse.json({ error: 'Could not load the numbers. Try again in a minute.' }, { status: 500 })
  }

  const createdAt = new Map(facts.users.map(u => [u.id, u.created_at]))
  // A partner's own account never counts as one of their signups.
  const partnerEmails = new Set(partners.map(p => p.email))
  const partnerIds = new Set(facts.users.filter(u => u.email && partnerEmails.has(u.email.toLowerCase())).map(u => u.id))
  const result = visible.map(p => {
    const campaign = growthCampaign(p.code)
    const signups = rows
      .filter(r => r.signup_campaign === campaign && !facts.internalIds.has(r.user_id) && !partnerIds.has(r.user_id))
      .map(r => ({ userId: r.user_id, createdAt: createdAt.get(r.user_id) ?? '', source: r.signup_source }))
      .filter(s => s.createdAt && (!p.since || s.createdAt >= p.since))
    return {
      code: p.code,
      since: p.since,
      ...(admin ? { email: p.email } : {}),
      summary: summarizeGrowth(signups, facts.connected, facts.firstPublishedAt),
    }
  })

  return NextResponse.json({ admin: !!admin, kpis: GROWTH_KPIS, partners: result })
}
