export const dynamic = 'force-dynamic'
export const maxDuration = 180
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { GoogleAIFileManager, FileState } from '@google/generative-ai/server'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { getSignedInUser } from '@/lib/mfa'
import { describeGeminiError, geminiModel, isGeminiTimeout } from '@/lib/gemini'
import {
  VIDEO_EDIT_MAX_BYTES, VIDEO_EDIT_MAX_SECONDS, VIDEO_EDIT_TYPES, editPrompt, parseEditPlan,
} from '@/lib/video-edit'
import { EditLimitError, reserveVideoEdit } from '@/lib/video-edit-server'

// One AI edit (lib/video-edit.ts): the browser has put the video in the media
// bucket under the creator's folder; this takes one paid edit, hands the file
// to Gemini, and returns the cuts and captions. The edit is given back if no
// plan comes out. Both copies of the video are deleted either way: the
// creator's browser keeps the original for the export.

// Gemini has to process a video before it can be asked about it.
const PROCESS_WAIT_MS = 60_000
const ASK_TOTAL_MS = 80_000
const ASK_ATTEMPT_MS = 60_000

export async function POST(request: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null) as { path?: unknown; duration?: unknown; type?: unknown } | null
  const path = typeof body?.path === 'string' ? body.path : ''
  const duration = Number(body?.duration)
  const mimeType = typeof body?.type === 'string' ? body.type : ''
  const db = getSupabaseAdmin()

  const dropUpload = async () => {
    if (!path.startsWith(`${user.id}/`)) return
    const { error } = await db.storage.from('media').remove([path])
    if (error) console.warn('[video-edit] could not delete the upload:', error.message)
  }

  if (!path.startsWith(`${user.id}/`) || path.includes('..')) {
    return NextResponse.json({ error: 'That upload is not yours.' }, { status: 400 })
  }
  if (!VIDEO_EDIT_TYPES.includes(mimeType)) {
    await dropUpload()
    return NextResponse.json({ error: 'Use an MP4 or MOV video.' }, { status: 400 })
  }
  if (!(duration > 0) || duration > VIDEO_EDIT_MAX_SECONDS + 1) {
    await dropUpload()
    return NextResponse.json({ error: `AI edits take videos up to ${VIDEO_EDIT_MAX_SECONDS / 60} minutes.` }, { status: 400 })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    await dropUpload()
    return NextResponse.json({ error: 'AI is not configured.' }, { status: 503 })
  }

  let slot
  try {
    slot = await reserveVideoEdit(db, user.id, user.email)
  } catch (err) {
    await dropUpload()
    if (err instanceof EditLimitError) {
      return NextResponse.json({ error: 'You have no AI edits left.', needsAddon: true, status: err.status }, { status: 402 })
    }
    console.error('[video-edit] could not take an edit:', err)
    return NextResponse.json({ error: 'Could not check your AI edits. Try again in a minute.' }, { status: 500 })
  }

  const files = new GoogleAIFileManager(apiKey)
  let geminiName: string | null = null
  try {
    const { data: blob, error: downloadError } = await db.storage.from('media').download(path)
    if (downloadError || !blob) throw new Error(`Could not read the upload: ${downloadError?.message ?? 'empty'}`)
    if (blob.size > VIDEO_EDIT_MAX_BYTES) throw new Error('The upload is larger than 50 MB.')
    const buffer = Buffer.from(await blob.arrayBuffer())

    const uploaded = await files.uploadFile(buffer, { mimeType, displayName: 'socialmate-edit' })
    geminiName = uploaded.file.name
    let file = uploaded.file
    const started = Date.now()
    while (file.state === FileState.PROCESSING) {
      if (Date.now() - started > PROCESS_WAIT_MS) throw new Error('Gemini took too long to read the video.')
      await new Promise(r => setTimeout(r, 2000))
      file = await files.getFile(file.name)
    }
    if (file.state !== FileState.ACTIVE) throw new Error(`Gemini could not read the video (${file.state}).`)

    const model = geminiModel(apiKey, { generationConfig: { responseMimeType: 'application/json', temperature: 0.3 } }, ASK_TOTAL_MS, ASK_ATTEMPT_MS)
    const result = await model.generateContent([
      { fileData: { mimeType: file.mimeType, fileUri: file.uri } },
      { text: editPrompt(duration) },
    ])
    const plan = parseEditPlan(result.response.text(), duration)

    return NextResponse.json({ plan, source: slot.source })
  } catch (err) {
    await slot.release()
    console.error('[video-edit] analysis failed:', describeGeminiError(err))
    const why = isGeminiTimeout(err) ? 'The AI took too long with this video.' : 'The AI could not edit this video.'
    return NextResponse.json({ error: `${why} Your edit was not used, so try again in a minute.` }, { status: 502 })
  } finally {
    await dropUpload()
    if (geminiName) await files.deleteFile(geminiName).catch(e => console.warn('[video-edit] could not delete the Gemini copy:', describeGeminiError(e)))
  }
}
