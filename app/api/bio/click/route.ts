export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { bioClickSource } from '@/lib/bio-source'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { link_id, user_id, from } = body

    if (!link_id || !user_id) {
      return NextResponse.json({ error: 'Missing link_id or user_id' }, { status: 400 })
    }

    // The platform the visitor came from (the bio page's own referrer, sent by
    // the button), not this request's referer, which is always the bio page.
    const referrer = bioClickSource(request.headers.get('user-agent'), typeof from === 'string' ? from : null)

    const db = getSupabaseAdmin()

    // Anyone can call this, so only a link that is on that person's page counts.
    const { data: page, error: pageError } = await db.from('bio_pages').select('links').eq('user_id', user_id).order('created_at').limit(1)
    if (pageError) console.warn('[bio/click] page read failed', pageError.message)
    const links = (page?.[0]?.links ?? []) as { id?: string }[]
    if (!links.some(l => l.id === link_id)) return NextResponse.json({ ok: true })

    const { error } = await db.from('bio_link_clicks').insert({
      link_id,
      user_id,
      referrer,
    })
    if (error) console.warn('[bio/click] insert failed', error.message)

    return NextResponse.json({ ok: true })
  } catch {
    // Non-fatal — never block navigation
    return NextResponse.json({ ok: true })
  }
}
