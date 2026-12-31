export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { resolveWorkspacePlan } from '@/lib/plan'
import { cleanDomain } from '@/lib/bio-page'
import { logIfRejected, sendMail } from '@/lib/mail'
import { SUPPORT_EMAIL } from '@/lib/contact'

// A person's own domain for their Link in Bio page. Saving one is a request:
// a domain only reaches us once the host accepts it, which is
// done by hand, so this tells the admin and proxy.ts serves the page after
// that. Until Dec 24, 2026 the screen gave DNS steps that led nowhere.

export async function PUT(request: NextRequest) {
  const store = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => store.getAll(), setAll: s => s.forEach(({ name, value, options }) => store.set(name, value, options)) } },
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null) as { domain?: unknown } | null
  const typed = typeof body?.domain === 'string' ? body.domain.trim() : ''
  const domain = typed ? cleanDomain(typed) : null
  if (typed && !domain) return NextResponse.json({ error: 'That doesn’t look like a domain. Try links.yourbrand.com.' }, { status: 400 })

  const db = getSupabaseAdmin()
  const [plan, { data: settings }, { data: pages, error: readError }] = await Promise.all([
    resolveWorkspacePlan(db, user.id, null),
    db.from('user_settings').select('custom_domain_unlocked').eq('user_id', user.id).maybeSingle(),
    db.from('bio_pages').select('id, slug, custom_domain').eq('user_id', user.id).order('created_at').limit(1),
  ])
  if (plan === 'free' && !settings?.custom_domain_unlocked) return NextResponse.json({ error: 'A custom domain comes with Pro and Agency.' }, { status: 403 })
  if (readError) return NextResponse.json({ error: 'Could not save your domain. Try again in a moment.' }, { status: 500 })
  const page = pages?.[0]
  if (!page) return NextResponse.json({ error: 'Save your page first, then add a domain.' }, { status: 400 })
  if (page.custom_domain === domain) return NextResponse.json({ domain })

  if (domain) {
    const { data: held, error } = await db.from('bio_pages').select('id').eq('custom_domain', domain).neq('id', page.id).limit(1)
    if (error) return NextResponse.json({ error: 'Could not save your domain. Try again in a moment.' }, { status: 500 })
    if (held?.length) return NextResponse.json({ error: 'That domain is already on another page.' }, { status: 409 })
  }

  const { error } = await db.from('bio_pages').update({ custom_domain: domain }).eq('id', page.id).eq('user_id', user.id)
  if (error) {
    console.error('[bio/domain] save failed:', error.message)
    return NextResponse.json({ error: 'Could not save your domain. Try again in a moment.' }, { status: 500 })
  }

  if (domain) {
    const message = `Custom domain for Link in Bio: ${domain} should show /l/${page.slug}. Railway's free plan takes one domain, which is ours, so this can't be switched on yet (TODO.md). Tell them.`
    const { error: noteError } = await db.from('feedback').insert({ user_id: user.id, type: 'general', message, email: user.email ?? null })
    if (noteError) console.error('[bio/domain] inbox note failed:', noteError.message)
    await logIfRejected('bio/domain', sendMail({ to: SUPPORT_EMAIL, subject: `Custom domain request: ${domain}`, html: `<p>${message}</p><p>From ${user.email ?? 'a user with no email'}.</p>`, replyTo: user.email ?? undefined }))
      .catch(e => console.error('[bio/domain] email failed:', e))
  }
  return NextResponse.json({ domain })
}
