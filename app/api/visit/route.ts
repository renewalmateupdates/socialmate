export const dynamic = 'force-dynamic'
import { createHmac } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { adminAccountId } from '@/lib/admin-account'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { PAGE_SPEED_EVENT, PAGE_VIEW_EVENT, browserOf, cameFrom, countryOf, isBot, makeRoom, pageOf, vitalsOf } from '@/lib/visits'

const room = makeRoom()
const done = () => new NextResponse(null, { status: 204 })

/**
 * One page opened, or one page's speed (components/VisitCounter.tsx). Always answers 204:
 * nobody is waiting, and a refusal would only show as an error in someone's browser.
 */
export async function POST(req: NextRequest) {
  const ua = req.headers.get('user-agent') ?? ''
  const site = req.headers.get('sec-fetch-site')
  if (isBot(ua) || (site && site !== 'same-origin')) return done()

  const text = await req.text().catch(() => '')
  if (!text || text.length > 2000) return done()
  let body: Record<string, unknown>
  try { body = JSON.parse(text) } catch { return done() }
  const path = pageOf(body?.path)
  if (!path) return done()

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) return done()
  // The address goes into the code and nowhere else.
  const address = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? ''
  const today = new Date().toISOString().slice(0, 10)
  const v = createHmac('sha256', secret).update(`visit ${today} ${address} ${ua}`).digest('base64url').slice(0, 12)
  if (!room(v, today)) return done()

  const country = countryOf(req.headers.get('cf-ipcountry'))
  const { device, browser, os } = browserOf(ua)
  const vitals = body.speed === undefined ? null : vitalsOf(body.speed)
  if (body.speed !== undefined && !vitals) return done()
  try {
    const db = getSupabaseAdmin()
    const { error } = await db.from('usage_events').insert({
      user_id: await adminAccountId(db),
      event_type: vitals ? PAGE_SPEED_EVENT : PAGE_VIEW_EVENT,
      metadata: vitals ? { path, device, country, ...vitals } : { v, path, from: cameFrom(body.tag, body.from), country, device, browser, os },
    })
    if (error) console.warn('[visit] not saved:', error.message)
  } catch (err) {
    console.warn('[visit] not saved:', err instanceof Error ? err.message : err)
  }
  return done()
}
