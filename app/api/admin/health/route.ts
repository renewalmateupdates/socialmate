export const dynamic = 'force-dynamic'
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { GEMINI_MODEL, GEMINI_MODELS, redactKeys, stableFlashModels } from '@/lib/gemini'
import { evaluateChecks } from '@/lib/health-checks'
import { DECLINED_PLATFORM_NAMES } from '@/lib/site-facts'

// Which features are actually switched on in this environment.
//
// The most expensive bug in this project is a feature that has never run once.
// Two guards already cover most of it: audit-schema-drift.py catches columns and
// tables the code names that do not exist, and audit-dead-features.py catches
// upserts whose ON CONFLICT target has no matching index. Neither can see the
// third cause, because it lives in Vercel rather than the repo — an integration
// whose API key was never set.
//
// That failure is completely silent. hooks/usePushNotifications.ts does
// `if (!vapidKey) { console.warn(...); return false }` and the subscribe button
// simply does nothing, forever, for everyone. Nothing surfaces it. The HERMES
// Gemini calls read GOOGLE_GENERATIVE_AI_API_KEY with no fallback, and its three
// tables have been empty since May.
//
// So: one endpoint that says which integrations are configured HERE, in the
// environment actually serving traffic. Run it against production and the answer
// is about production, which is the whole point — a local .env.local proves
// nothing about what Vercel has.
//
// Presence only. This never returns a value, a length, or a prefix. An admin
// wanting to know WHICH key is set can look in Vercel; an endpoint that leaks
// key material because someone wanted a nicer debug view is not worth it.
//
// One live check on top (Nov 19, 2026): presence is not working. That day every
// AI request hung or failed while this endpoint said AI was configured, and the
// cause could not be seen without the production key or Vercel's logs. So it
// asks Gemini for one word with the key this deployment has, and reports what
// Google answered: the HTTP status, Google's own error text with anything
// key-shaped removed, how long it took, and which flash models the key can
// use. Still never the key.
//
// The model list alone did not say which model to move to: on Nov 19 the old
// model was still listed and simply never answered. Requests now try the
// models in GEMINI_MODELS in order (lib/gemini.ts), so the check asks each of
// them and says which one requests are getting their answer from
// (`answeredBy`). When none answers, it asks every other stable Flash model the
// key lists (no previews, aliases, image, speech or live variants) and reports
// which ones replied. `?try=gemini-a,gemini-b` asks those too, either way.

type GeminiAnswer = {
  model: string
  ok: boolean
  status?: number
  ms?: number
  error?: string
  /** the start of what the model said, to show it really answered */
  reply?: string
}

type GeminiProbe = {
  /** the model we want, first in GEMINI_MODELS */
  model: string
  /** true when some model in GEMINI_MODELS answered, so AI requests work */
  ok: boolean
  /** the first model in GEMINI_MODELS that answered: the one requests get their answer from now */
  answeredBy?: string
  /** each model in GEMINI_MODELS, in the order requests try them */
  chain: GeminiAnswer[]
  error?: string
  /** whether GEMINI_MODEL is in the key's model list */
  modelListed?: boolean
  /** models in GEMINI_MODELS that the key's model list does not have */
  missingFromList?: string[]
  flashModels?: string[]
  /** other models asked the same question: the ones that answered come first */
  alternatives?: GeminiAnswer[]
}

const GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta'
const PROBE_TIMEOUT_MS = 20_000
const MAX_ALTERNATIVES = 10

/** A model name that is safe to put in the request path. */
const MODEL_NAME = /^gemini-[a-z0-9.-]{1,60}$/

async function askGemini(model: string, headers: Record<string, string>): Promise<GeminiAnswer> {
  const answer: GeminiAnswer = { model, ok: false }
  const started = Date.now()
  try {
    const res = await fetch(`${GEMINI_API}/models/${model}:generateContent`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply with the single word OK.' }] }] }),
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      cache: 'no-store',
    })
    answer.status = res.status
    answer.ok = res.ok
    const body = (await res.json().catch(() => null)) as {
      error?: { status?: string; message?: string }
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    } | null
    if (res.ok) {
      answer.reply = (body?.candidates?.[0]?.content?.parts ?? []).map(p => p.text ?? '').join('').trim().slice(0, 40)
    } else {
      answer.error = redactKeys([body?.error?.status, body?.error?.message].filter(Boolean).join(': ') || `HTTP ${res.status}`)
    }
  } catch (err) {
    answer.error = err instanceof Error && err.name === 'TimeoutError'
      ? `No answer within ${PROBE_TIMEOUT_MS / 1000} seconds`
      : redactKeys(err instanceof Error ? err.message : String(err))
  }
  answer.ms = Date.now() - started
  return answer
}

/** Every model this key can call, or null when the list could not be read. */
async function listModels(headers: Record<string, string>): Promise<string[] | null> {
  try {
    const res = await fetch(`${GEMINI_API}/models?pageSize=200`, { headers, signal: AbortSignal.timeout(10_000), cache: 'no-store' })
    if (!res.ok) return null
    const body = (await res.json()) as { models?: { name?: string }[] }
    return (body.models ?? []).map(m => (m.name ?? '').replace(/^models\//, '')).filter(Boolean)
  } catch {
    return null
  }
}

async function probeGemini(tryModels: string[]): Promise<GeminiProbe> {
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key) return { model: GEMINI_MODEL, ok: false, chain: [], error: 'GEMINI_API_KEY is not set' }
  const headers = { 'x-goog-api-key': key, 'Content-Type': 'application/json' }

  const [chain, names] = await Promise.all([
    Promise.all(GEMINI_MODELS.map(m => askGemini(m, headers))),
    listModels(headers),
  ])
  const answered = chain.find(a => a.ok)
  const probe: GeminiProbe = { model: GEMINI_MODEL, ok: !!answered, answeredBy: answered?.model, chain }
  if (!answered) probe.error = 'No model in GEMINI_MODELS answered; see chain and alternatives'
  if (names) {
    probe.modelListed = names.includes(GEMINI_MODEL)
    probe.missingFromList = GEMINI_MODELS.filter(m => !names.includes(m))
    probe.flashModels = names.filter(n => n.includes('flash')).sort()
  }

  const others = (tryModels.length > 0 ? tryModels : answered ? [] : stableFlashModels(names ?? []))
    .filter(m => !GEMINI_MODELS.includes(m))
    .slice(0, MAX_ALTERNATIVES)
  if (others.length > 0) {
    const answers = await Promise.all(others.map(m => askGemini(m, headers)))
    probe.alternatives = answers.sort((a, b) => Number(b.ok) - Number(a.ok) || (a.ms ?? 0) - (b.ms ?? 0))
  }
  return probe
}

function present(name: string): boolean {
  const v = process.env[name]
  return typeof v === 'string' && v.trim().length > 0
}

export async function GET(req: Request) {
  const user = await requireAdmin()
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const tryModels = Array.from(new Set(
    (new URL(req.url).searchParams.get('try') ?? '').split(',').map(s => s.trim()).filter(s => MODEL_NAME.test(s)),
  ))

  // A platform that declined SocialMate is listed but never counted as broken
  // (lib/health-checks.ts), so `ok: true` is the normal state of a healthy deploy.
  const { broken, features } = evaluateChecks(present, DECLINED_PLATFORM_NAMES)
  const gemini = await probeGemini(tryModels)

  return NextResponse.json({
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV || 'unknown',
    checkedAt: new Date().toISOString(),
    ok: broken.length === 0 && gemini.ok,
    brokenCount: broken.length,
    // A real request with this deployment's key, not just "the variable is set".
    gemini,
    // Unconfigured first: this is a list of things that are quietly not working.
    features,
  })
}
