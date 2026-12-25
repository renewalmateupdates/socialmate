export const dynamic = 'force-dynamic'
export const maxDuration = 120
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { describeGeminiError, geminiModel, isGeminiTimeout } from '@/lib/gemini'
import { PICKS_MAX_BYTES, PICKS_MAX_CLIPS, looksLikeAac, parsePicks, picksPrompt } from '@/lib/clips/picks'
import { EditLimitError, reserveVideoEdit } from '@/lib/video-edit-server'

// The clip maker's AI picks (lib/clips/picks.ts). The browser sends only the
// sound of the moments it found, never the video. One paid AI edit is taken
// first and given back if no picks come out. Nothing is stored.

const ASK_TOTAL_MS = 90_000
const ASK_ATTEMPT_MS = 45_000

export async function POST(request: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const form = await request.formData().catch(() => null)
  const files = (form?.getAll('clip') ?? []).filter((f): f is File => f instanceof File)
  const about = String(form?.get('about') ?? '').trim().slice(0, 200)
  if (!files.length || files.length > PICKS_MAX_CLIPS) {
    return NextResponse.json({ error: `Send between 1 and ${PICKS_MAX_CLIPS} clips.` }, { status: 400 })
  }
  if (files.reduce((n, f) => n + f.size, 0) > PICKS_MAX_BYTES) {
    return NextResponse.json({ error: 'Those clips are too long to send together. Pick shorter ones.' }, { status: 413 })
  }
  const sounds = await Promise.all(files.map(async f => Buffer.from(await f.arrayBuffer())))
  if (!sounds.every(looksLikeAac)) return NextResponse.json({ error: 'The clips’ sound did not arrive intact. Try again.' }, { status: 400 })

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'AI is not configured.' }, { status: 503 })

  let slot
  try {
    slot = await reserveVideoEdit(getSupabaseAdmin(), user.id, user.email)
  } catch (err) {
    if (err instanceof EditLimitError) return NextResponse.json({ error: 'You have no AI edits left.', needsAddon: true, status: err.status }, { status: 402 })
    console.error('[clip-picks] could not take an edit:', err)
    return NextResponse.json({ error: 'Could not check your AI edits. Try again in a minute.' }, { status: 500 })
  }

  try {
    const model = geminiModel(apiKey, { feature: 'clip picks', userId: user.id }, { generationConfig: { responseMimeType: 'application/json', temperature: 0.5 } }, ASK_TOTAL_MS, ASK_ATTEMPT_MS)
    const result = await model.generateContent([
      { text: picksPrompt(files.map(() => 0), about) },
      ...sounds.flatMap((s, i) => [{ text: `Clip ${i}:` }, { inlineData: { mimeType: 'audio/aac', data: s.toString('base64') } }]),
    ])
    const picks = parsePicks(result.response.text(), files.length)
    if (!picks.length) throw new Error('No usable picks in the answer.')
    return NextResponse.json({ picks, source: slot.source })
  } catch (err) {
    await slot.release()
    console.error('[clip-picks] failed:', describeGeminiError(err))
    const why = isGeminiTimeout(err) ? 'The AI took too long.' : 'The AI could not judge these clips.'
    return NextResponse.json({ error: `${why} Your edit was not used, so try again in a minute.` }, { status: 502 })
  }
}
