export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { recordFunnel } from '@/lib/usage'
import { cleanBioPage } from '@/lib/bio-page'
import { SUPPORT_EMAIL } from '@/lib/contact'

// The signed-in person's own Link in Bio page: read it, check a page URL is
// free (?slug=), save it. Every read and write below names their user id.

async function currentUser() {
  const store = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => store.getAll(), setAll: s => s.forEach(({ name, value, options }) => store.set(name, value, options)) } },
  )
  const { data: { user } } = await getSignedInUser(supabase)
  return user
}

// The oldest row, not maybeSingle(): nothing in the table stops a person having two.
async function ownPage(db: SupabaseClient, userId: string) {
  const { data, error } = await db.from('bio_pages').select('*').eq('user_id', userId).order('created_at').limit(1)
  if (error) console.error('[bio/page] read failed:', error.message)
  return { page: data?.[0] ?? null, failed: Boolean(error) }
}

export async function GET(request: NextRequest) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const db = getSupabaseAdmin()

  const slug = request.nextUrl.searchParams.get('slug')?.trim().toLowerCase()
  if (slug) {
    const { data, error } = await db.from('bio_pages').select('user_id').eq('slug', slug).limit(1)
    if (error) return NextResponse.json({ error: 'Could not check that page URL.' }, { status: 500 })
    return NextResponse.json({ available: !data?.length || data[0].user_id === user.id })
  }

  const { page, failed } = await ownPage(db, user.id)
  if (failed) return NextResponse.json({ error: 'Could not load your page. Refresh to try again.' }, { status: 500 })
  return NextResponse.json({ page })
}

export async function PUT(request: NextRequest) {
  const user = await currentUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { page: fields, error: invalid } = cleanBioPage(await request.json().catch(() => null))
  const db = getSupabaseAdmin()
  if (!fields) {
    recordFunnel(db, user.id, 'bio_page_save_failed', { reason: invalid })
    return NextResponse.json({ error: invalid }, { status: 400 })
  }

  const { page: existing, failed } = await ownPage(db, user.id)
  if (failed) return NextResponse.json({ error: 'Could not save your page. Try again in a moment.' }, { status: 500 })

  // Until Dec 31, 2026 nothing read is_published and every save set it to true, so a
  // page couldn't be taken down. Only we set it to false, by hand.
  if (existing?.is_published === false) {
    recordFunnel(db, user.id, 'bio_page_save_failed', { reason: 'taken_down' })
    return NextResponse.json({ error: `This page was taken down because it breaks our Terms. Write to ${SUPPORT_EMAIL} if that’s a mistake.` }, { status: 403 })
  }

  const row = { ...fields, updated_at: new Date().toISOString() }
  const { data, error } = existing
    ? await db.from('bio_pages').update(row).eq('id', existing.id).eq('user_id', user.id).select().single()
    : await db.from('bio_pages').insert({ user_id: user.id, is_published: true, ...row }).select().single()

  if (error) {
    const taken = error.code === '23505' // the page URL is unique across everyone
    if (!taken) console.error('[bio/page] save failed:', error.message)
    recordFunnel(db, user.id, 'bio_page_save_failed', { reason: taken ? 'taken' : 'database' })
    return NextResponse.json({ error: taken ? 'That page URL is taken. Pick another one.' : 'Could not save your page. Try again in a moment.' }, { status: taken ? 409 : 500 })
  }

  recordFunnel(db, user.id, 'bio_page_saved', { first: !existing, links: fields.links.length, socials: Object.keys(fields.socials).length, theme: fields.theme })
  return NextResponse.json({ page: data })
}
