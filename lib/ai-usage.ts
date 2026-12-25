import { getSupabaseAdmin } from '@/lib/supabase-admin'
import { adminAccountId } from '@/lib/admin-account'

/**
 * What the AI costs, and a stop on one account running it up (Dec 25, 2026).
 *
 * Every Gemini call goes through lib/gemini.ts, which writes one usage_events
 * row here: what it was for, whose it was, which model answered, how many
 * tokens it read and wrote, and how long it took. Never what was asked or
 * answered. Before this, credits were counted and nothing knew what a credit
 * costs us.
 *
 * Tokens are stored, dollars are not: a price is worked out when it is read,
 * so correcting a price below corrects every month at once.
 */
export const AI_CALL_EVENT = 'ai_call'

/** What a call is for, and whose it is. null is our own work (the newsletter, the blog). */
export type AiUse = {
  feature: string
  userId: string | null
  /** For AI that takes no credits: the most times one account may use it in a UTC day. */
  perDay?: number
}

/** The parts of Gemini's usageMetadata that cost money. */
export type TokenCounts = {
  promptTokenCount?: number
  candidatesTokenCount?: number
  /** Thinking, billed as output. Not in the SDK's types yet. */
  thoughtsTokenCount?: number
  cachedContentTokenCount?: number
}

export type AiCall = {
  feature: string
  /** The model that answered, or null when none did. */
  model: string | null
  /** Tokens read. */
  in: number
  /** Tokens written, thinking included. */
  out: number
  ms: number
  ok: boolean
  /** Models that were asked first and did not answer, with why. */
  missed?: string[]
}

/**
 * Google's paid prices in dollars per million tokens, thinking counted as output,
 * from https://aistudio.google.com/docs/pricing on Dec 25, 2026. While the key
 * is on the free tier nothing is billed, and these say what the same calls would cost.
 */
const PRICES: Record<string, { from: string; in: number; out: number }[]> = {
  'gemini-3.8-flash': [{ from: '2026-01-01', in: 0.75, out: 3.75 }, { from: '2027-01-01', in: 1.5, out: 7.5 }],
  'gemini-3.6-flash': [{ from: '2026-01-01', in: 0.75, out: 3.75 }, { from: '2027-01-01', in: 1.5, out: 7.5 }],
  'gemini-3.5-flash-lite': [{ from: '2026-01-01', in: 0.3, out: 2.5 }],
}

/** Dollars at the paid price on the day of the call. An unknown model takes the dearest price, so it can't hide. */
export function aiCost(call: Pick<AiCall, 'model' | 'in' | 'out'>, at: string): number {
  if (!call.model) return 0
  const steps = PRICES[call.model] ?? [{ from: '', in: 1.5, out: 7.5 }]
  const price = steps.filter(s => s.from <= at.slice(0, 10)).at(-1) ?? steps[0]
  return (tokens(call.in) * price.in + tokens(call.out) * price.out) / 1_000_000
}

/** People can add usage rows of their own (never change any), so a number that no call could have is no number. */
const tokens = (n: unknown) => (typeof n === 'number' && n >= 0 && n <= 2_000_000 ? n : 0)

export type AiSpend = { feature: string; calls: number; failed: number; in: number; out: number; dollars: number }

/** Calls added up by what they were for, dearest first. */
export function aiSpend(rows: { created_at: string; metadata: AiCall }[]): AiSpend[] {
  const by = new Map<string, AiSpend>()
  for (const { created_at, metadata: call } of rows) {
    const feature = String(call?.feature ?? 'unknown')
    const sum = by.get(feature) ?? { feature, calls: 0, failed: 0, in: 0, out: 0, dollars: 0 }
    sum.calls++
    if (!call?.ok) sum.failed++
    sum.in += call?.in ?? 0
    sum.out += call?.out ?? 0
    sum.dollars += aiCost(call, created_at)
    by.set(feature, sum)
  }
  return Array.from(by.values()).sort((a, b) => b.dollars - a.dollars || b.calls - a.calls)
}

export function tokensOf(usage: TokenCounts | undefined): Pick<AiCall, 'in' | 'out'> {
  return { in: tokens(usage?.promptTokenCount), out: tokens(usage?.candidatesTokenCount) + tokens(usage?.thoughtsTokenCount) }
}

/** How long a finished answer waits for its record. It is a few dozen milliseconds after a call of seconds. */
const RECORD_WAIT_MS = 1_500

/** Never throws, and never holds an answer back for long. */
export async function recordAiCall(use: AiUse, call: Omit<AiCall, 'feature'>): Promise<void> {
  try {
    const db = getSupabaseAdmin()
    const save = async () => {
      const userId = use.userId ?? await adminAccountId(db)
      const { error } = await db.from('usage_events').insert({ user_id: userId, event_type: AI_CALL_EVENT, metadata: { feature: use.feature, ...call } })
      if (error) throw new Error(error.message)
    }
    const saved = save().catch(err => console.warn(`[ai] ${use.feature} call not recorded:`, err instanceof Error ? err.message : err))
    await Promise.race([saved, new Promise(done => setTimeout(done, RECORD_WAIT_MS))])
  } catch (err) {
    console.warn(`[ai] ${use.feature} call not recorded:`, err instanceof Error ? err.message : err)
  }
}

/**
 * The most AI calls one account can make in a UTC day, whatever it spends credits on.
 * The heaviest honest day is a Monday on HERMES Pro: up to 250 first emails (10 campaigns
 * of 25 people), plus that day's follow-ups and agents.
 */
export const AI_CALLS_PER_DAY = 500

/** The model was not asked, because a limit of ours was reached. */
export class AiLimitError extends Error {
  constructor(message: string) {
    super(message)
    Object.setPrototypeOf(this, AiLimitError.prototype)
    this.name = 'AiLimitError'
  }
}

/** Dollars a day at the paid price. Unset while the key is on Google's free tier, which can't bill. */
export function dailyBudget(raw = process.env.AI_DAILY_BUDGET_USD): number | null {
  const n = Number(raw)
  return raw && Number.isFinite(n) && n > 0 ? n : null
}

const startOfDay = (now: number) => new Date(now).toISOString().slice(0, 10) + 'T00:00:00Z'

/**
 * Throws AiLimitError when the account, or all of SocialMate, has used its share of
 * today. A check that can't be made lets the call through: a hiccup of ours must not
 * switch the AI off.
 */
export async function checkAiLimits(use: AiUse, now: number = Date.now()): Promise<void> {
  try {
    const db = getSupabaseAdmin()
    const budget = dailyBudget()
    const today = <T extends string>(columns: T, options?: { count: 'exact'; head: true }) =>
      db.from('usage_events').select(columns, options).eq('event_type', AI_CALL_EVENT).gte('created_at', startOfDay(now))
    const mine = () => today('id', { count: 'exact', head: true }).eq('user_id', use.userId!)
    const [account, feature, all] = await Promise.all([
      use.userId ? mine() : null,
      use.userId && use.perDay ? mine().eq('metadata->>feature', use.feature) : null,
      budget ? today('metadata, created_at').limit(1000) : null,
    ])
    for (const read of [account, feature, all]) if (read?.error) throw new Error(read.error.message)
    if ((account?.count ?? 0) >= AI_CALLS_PER_DAY || (use.perDay && (feature?.count ?? 0) >= use.perDay)) {
      throw new AiLimitError('You have reached today\u2019s limit for this. It starts again at midnight UTC, and nothing was charged.')
    }
    const calls = (all?.data ?? []) as unknown as { metadata: AiCall; created_at: string }[]
    const spent = calls.reduce((sum, row) => sum + aiCost(row.metadata, row.created_at), 0)
    // A thousand calls in a day is past any budget that would be set here, and past what one read returns.
    if (budget && (spent >= budget || calls.length >= 1000)) {
      console.error(`[ai] today's budget of $${budget} is used up`)
      throw new AiLimitError('The AI is resting until midnight UTC. Nothing was charged.')
    }
  } catch (err) {
    if (err instanceof AiLimitError) throw err
    console.warn('[ai] could not check today\u2019s limits, asking anyway:', err instanceof Error ? err.message : err)
  }
}
