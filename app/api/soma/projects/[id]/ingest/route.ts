export const dynamic = 'force-dynamic'
// The diff call sends two full master docs to Gemini; give it headroom past the
// default serverless timeout so a slow analysis isn't killed mid-flight.
export const maxDuration = 60
import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { SOMA_COSTS } from '@/lib/soma-costs'
import { requireAdmin } from '@/lib/admin-auth'
import { MAX_DOC_CHARS as MAX_CHARS, fetchDocText } from '@/lib/soma-fetch-doc'
import { geminiModel } from '@/lib/gemini'
import { getSignedInUser } from '@/lib/mfa'

const INGEST_COST = SOMA_COSTS.ingest_weekly // 25

// Ceiling on what actually reaches Gemini in one prompt.
//
// The diff prompt used to embed BOTH full master docs. At CLAUDE.md's current
// size that is ~375,000 characters (~95k tokens), and generating against a
// prompt that large takes longer than Vercel Hobby's hard 60s function ceiling.
// The function was killed mid-flight and the browser reported it as
// "Network error. Please try again", which is the least useful description of a
// timeout available.
const MAX_PROMPT_CHARS = 60_000

/**
 * What changed, computed here rather than by asking Gemini to read two books.
 *
 * Master docs are append-and-annotate: a session adds sections and occasionally
 * edits an older paragraph. So a line is "new" when its trimmed text does not
 * appear anywhere in the previous version. Short lines (blank, `---`, fence
 * markers) match too easily to judge on their own, so they are kept only when
 * they fall inside a run of genuinely new lines, which preserves code blocks
 * and tables intact.
 *
 * This is not a minimal diff and does not try to be. It answers "what should
 * SOMA read this week", and for that, over-including a little context is a
 * feature.
 */
function extractNewContent(oldText: string, newText: string, cap: number): string {
  const SHORT = 12
  const NL = '\n'
  const seen = new Set(
    oldText.split(NL).map(l => l.trim()).filter(l => l.length > SHORT)
  )

  const runs: string[] = []
  let run: string[] = []
  const flush = () => { if (run.length) { runs.push(run.join(NL)); run = [] } }

  for (const line of newText.split(NL)) {
    const t = line.trim()
    const isNew = t.length > SHORT ? !seen.has(t) : run.length > 0
    if (isNew) run.push(line)
    else flush()
  }
  flush()

  return runs.join(NL + NL + '[...]' + NL + NL).slice(0, cap)
}

function parseGeminiJson(text: string): any {
  return JSON.parse(text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim())
}

async function getUser() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cs) => cs.forEach(({ name, value, options }) => cookieStore.set(name, value, options)),
      },
    }
  )
  const { data: { user } } = await getSignedInUser(supabase)
  return user
}

// POST /api/soma/projects/[id]/ingest
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const { id: projectId } = await params

    const body = await req.json()
    const { content: submitted, input_method, filename, source_url } = body as {
      content: string
      input_method: 'text' | 'file' | 'url'
      filename?: string
      source_url?: string
    }

    if (input_method !== 'url' && !submitted?.trim()) return NextResponse.json({ error: 'content is required' }, { status: 400 })
    if (input_method === 'url' && !source_url?.trim()) return NextResponse.json({ error: 'Enter a link to read.' }, { status: 400 })
    if ((submitted?.length ?? 0) > MAX_CHARS) return NextResponse.json({
      error: `Document is too large (${submitted.length.toLocaleString()} chars). Maximum is ${MAX_CHARS.toLocaleString()} characters.`
    }, { status: 400 })

    const admin = getSupabaseAdmin()
    // Prefer GEMINI_API_KEY — the key the entire rest of the app uses and the
    // one that's known good. GOOGLE_AI_API_KEY is only a fallback: a stale/invalid
    // GOOGLE_AI_API_KEY in the environment was being picked first here and getting
    // rejected by Google ("API key not valid"), which broke every SOMA run.
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY
    if (!apiKey) return NextResponse.json({ error: 'AI service not configured' }, { status: 500 })

    // Verify project belongs to user
    const { data: project } = await admin
      .from('soma_projects')
      .select('id, workspace_id')
      .eq('id', projectId)
      .eq('user_id', user.id)
      .single()

    if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 })

    // Check credits
    const { data: workspace } = await admin
      .from('workspaces')
      .select('id, soma_credits_monthly, soma_credits_used, soma_credits_purchased')
      .eq('id', project.workspace_id)
      .single()

    if (!workspace) return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })

    const monthly   = workspace.soma_credits_monthly ?? 0
    const used      = workspace.soma_credits_used ?? 0
    const purchased = workspace.soma_credits_purchased ?? 0
    const remaining = Math.max(0, monthly - used) + purchased

    if (remaining < INGEST_COST) return NextResponse.json({ error: 'insufficient_soma_credits' }, { status: 402 })

    // A link is read here, after ownership and credits are checked. The page
    // used to send "Auto-collected from: <link>" as the document, and nothing
    // ever fetched it, so every URL ingestion diffed that one line.
    let content = submitted ?? ''
    if (input_method === 'url') {
      const fetched = await fetchDocText(source_url ?? '')
      if (!fetched.ok) return NextResponse.json({ error: fetched.error }, { status: 400 })
      if (fetched.text.length > MAX_CHARS) {
        return NextResponse.json({ error: `That page has ${fetched.text.length.toLocaleString()} characters of text. The maximum is ${MAX_CHARS.toLocaleString()}.` }, { status: 400 })
      }
      content = fetched.text
    }

    // Load SOMA's memory for this project
    const { data: memory } = await admin
      .from('soma_project_memory')
      .select('topics_covered, angles_used, running_summary, total_posts_generated')
      .eq('project_id', projectId)
      .maybeSingle()

    const memoryBlock = memory?.running_summary
      ? `SOMA MEMORY — What has already been covered for this project:
${memory.running_summary}

Topics already posted about: ${(memory.topics_covered as string[] ?? []).join(', ') || 'none yet'}
Angles already used: ${(memory.angles_used as string[] ?? []).join(', ') || 'none yet'}
Total posts generated so far: ${memory.total_posts_generated ?? 0}

Do NOT repeat or re-extract themes, wins, or angles that are already in SOMA's memory above.`
      : 'SOMA MEMORY: No previous content generated for this project yet — this is a fresh start.'

    // Get recent docs for this project. We diff against the most recent doc whose
    // content actually DIFFERS from what's being submitted — this skips orphan
    // versions left behind by an earlier failed attempt (which saved this exact
    // doc), so the diff never ends up comparing the doc against itself.
    const trimmedContent = content.trim()
    const { data: recentDocs } = await admin
      .from('soma_master_docs')
      .select('id, version, content')
      .eq('project_id', projectId)
      .order('version', { ascending: false })
      .limit(5)

    const latestVersion = recentDocs?.[0]?.version ?? 0
    const nextVersion   = latestVersion + 1
    const prevDoc       = (recentDocs ?? []).find(d => (d.content ?? '').trim() !== trimmedContent) ?? null

    // Compute the delta before building the prompt, so an unchanged upload is
    // rejected for 0 credits instead of costing 25 to be told nothing happened.
    const newOnly = prevDoc
      ? extractNewContent(prevDoc.content ?? '', trimmedContent, MAX_PROMPT_CHARS)
      : ''
    if (prevDoc && newOnly.trim().length < 200) {
      return NextResponse.json({
        error: `No meaningful changes found against v${prevDoc.version}. Add this week's update to the doc before submitting.`,
      }, { status: 400 })
    }
    console.log(
      '[soma/ingest] project:', projectId,
      '| newDoc:', trimmedContent.length,
      '| prevDoc:', prevDoc?.content?.length ?? 0,
      '| sentToGemini:', prevDoc ? newOnly.length : Math.min(trimmedContent.length, MAX_PROMPT_CHARS)
    )

    // responseMimeType JSON forces raw parseable JSON (no fences, no preamble),
    // which is what parseGeminiJson expects. The gemini-2.5-era temperature and
    // thinkingConfig were dropped: gemini-3 deprecates the sampling params and
    // controls reasoning differently, and the real cause of the earlier failures
    // was a dead API key + a retired model, not a thinking budget.
    // Up to 50 s across the models in GEMINI_MODELS, leaving the 60 s function
    // time to save. Only a quick failure (503, 429, 404) moves to the next
    // model: a long document can take a while to write.
    const model = geminiModel(apiKey, { feature: 'SOMA document', userId: user.id }, {
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: 65536,
      },
    }, 50_000, 50_000)

    const prompt = prevDoc
      ? `You are SOMA, a Self-Optimizing Media Agent acting as a professional social media manager.

${memoryBlock}

---

Your task: Compare the PREVIOUS and CURRENT master docs head to toe. Extract ONLY what is new, changed, or different — and cross-reference against SOMA's memory above to avoid repeating anything already covered.

Return ONLY valid JSON (no markdown):
{
  "key_themes": ["new themes not in memory"],
  "wins": ["new wins only — not previously posted"],
  "challenges": ["new challenges only"],
  "directional_shifts": ["things that changed direction since last version"],
  "content_angles": ["5 fresh angles SOMA has NOT used yet — be specific"],
  "emotional_tone": "grinding",
  "diff_summary": "One sentence: what is new this week that SOMA hasn't covered yet.",
  "memory_update": "2-3 sentences summarizing what new ground this ingestion covers. Written as notes a social media manager would keep to remember what they've already posted about."
}

NEW AND CHANGED CONTENT (v${nextVersion}, already diffed against v${prevDoc.version} — everything below is new or edited since last week):
${newOnly}

Rules: emotional_tone must be: high, reflective, grinding, or celebratory. Be specific and concrete. The memory_update field is mandatory. Everything above is already known to be new, so do not hedge about whether it changed.`
      : `You are SOMA, a Self-Optimizing Media Agent acting as a professional social media manager.

${memoryBlock}

---

Your task: Analyze this master doc and extract the most compelling content themes and angles. This is the first submission for this project.

Return ONLY valid JSON (no markdown):
{
  "key_themes": ["theme1", "theme2"],
  "wins": ["win1"],
  "challenges": ["challenge1"],
  "directional_shifts": ["shift1"],
  "content_angles": ["angle1", "angle2", "angle3", "angle4", "angle5"],
  "emotional_tone": "grinding",
  "diff_summary": "First submission — baseline established.",
  "memory_update": "2-3 sentences summarizing what this first submission covers. Written as notes a social media manager would keep."
}

MASTER DOC:
${content.slice(0, MAX_PROMPT_CHARS)}

Rules: Be specific. emotional_tone must be: high, reflective, grinding, or celebratory. The memory_update field is mandatory.`

    let extracted_insights: any
    try {
      const result = await model.generateContent(prompt)
      const resp   = result.response
      const raw    = resp.text()
      if (!raw?.trim()) {
        const reason = resp.candidates?.[0]?.finishReason ?? 'empty response'
        throw new Error(`Gemini returned no text (finishReason: ${reason})`)
      }
      extracted_insights = parseGeminiJson(raw)
    } catch (aiErr: any) {
      const detail = (aiErr?.message || 'unknown error').slice(0, 200)
      console.error('[SOMA Ingest] Gemini error:', detail,
        '| docChars:', content.length, '| prevChars:', prevDoc?.content?.length ?? 0)
      // Surface the real reason on-screen so a repeat failure is diagnosable —
      // but only to admins. This used to show every customer the raw Gemini
      // error (API URLs, HTTP codes, internal messages included), which reads
      // as broken and unprofessional to a paying Agency customer with no way
      // to act on it. Admins still get the full detail for exactly the
      // debugging PR #527 added this for; everyone else gets a clean message.
      const admin = await requireAdmin()
      return NextResponse.json(
        { error: admin ? `AI analysis failed: ${detail}` : 'AI analysis failed. Please try again in a few minutes.' },
        { status: 500 }
      )
    }

    // Persist the new master doc version now that analysis has succeeded. Doing
    // this AFTER the AI call (rather than before) means a failed attempt never
    // leaves an orphan version behind that would poison the next diff.
    const { error: docErr } = await admin
      .from('soma_master_docs')
      .insert({
        project_id:   projectId,
        workspace_id: project.workspace_id,
        user_id:      user.id,
        version:      nextVersion,
        content:      trimmedContent,
        filename:     filename ?? null,
        input_method: input_method ?? 'text',
        source_url:   source_url ?? null,
      })

    if (docErr) return NextResponse.json({ error: 'Failed to save doc' }, { status: 500 })

    // Remember the link, so the next ingestion starts with it filled in.
    if (input_method === 'url') {
      const { error: linkErr } = await admin
        .from('soma_projects')
        .update({ auto_collect_url: source_url!.trim() })
        .eq('id', projectId)
      if (linkErr) console.warn('[SOMA Project Ingest] could not save the doc link', linkErr)
    }

    // Update SOMA's project memory with what was just ingested
    const newTopics = Array.from(new Set([
      ...(memory?.topics_covered as string[] ?? []),
      ...(extracted_insights.key_themes ?? []),
    ]))
    const newAngles = Array.from(new Set([
      ...(memory?.angles_used as string[] ?? []),
      ...(extracted_insights.content_angles ?? []),
    ]))
    const previousSummary = memory?.running_summary ?? ''
    const memoryUpdate    = extracted_insights.memory_update ?? ''
    const newSummary      = previousSummary
      ? `${previousSummary}\n\n[v${nextVersion} — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}]: ${memoryUpdate}`
      : `[v${nextVersion} — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}]: ${memoryUpdate}`

    await admin.from('soma_project_memory').upsert(
      {
        project_id:     projectId,
        workspace_id:   project.workspace_id,
        user_id:        user.id,
        topics_covered: newTopics,
        angles_used:    newAngles,
        running_summary: newSummary,
        updated_at:     new Date().toISOString(),
      },
      { onConflict: 'project_id' }
    )

    // Store ingestion record
    const { data: ingestion, error: ingErr } = await admin
      .from('soma_weekly_ingestion')
      .insert({
        project_id:            projectId,
        workspace_id:          project.workspace_id,
        user_id:               user.id,
        week_label:            `v${nextVersion} — ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
        raw_input:             content.trim(),
        extracted_insights,
        is_diff:               !!prevDoc,
        generated_posts_count: 0,
      })
      .select('id')
      .single()

    if (ingErr || !ingestion) return NextResponse.json({ error: 'Failed to save ingestion' }, { status: 500 })

    // Deduct credits
    const monthlyAvailable = Math.max(0, monthly - used)
    const newUsed      = monthlyAvailable >= INGEST_COST ? used + INGEST_COST : monthly
    const newPurchased = monthlyAvailable >= INGEST_COST ? purchased : purchased - (INGEST_COST - monthlyAvailable)
    const balanceAfter = Math.max(0, monthly - newUsed) + newPurchased

    await admin.from('workspaces').update({ soma_credits_used: newUsed, soma_credits_purchased: newPurchased }).eq('id', workspace.id)
    await admin.from('soma_credit_ledger').insert({
      workspace_id:  workspace.id,
      user_id:       user.id,
      action_type:   'ingest_weekly',
      credits_used:  INGEST_COST,
      balance_after: balanceAfter,
    })

    return NextResponse.json({
      success:            true,
      ingestion_id:       ingestion.id,
      doc_version:        nextVersion,
      is_diff:            !!prevDoc,
      extracted_insights,
      memory_updated:     true,
    })
  } catch (err) {
    console.error('[SOMA Project Ingest POST]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
