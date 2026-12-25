#!/usr/bin/env node
/**
 * lib/ai-usage.ts: what every AI call costs, and the stop on one account
 * running it up (Dec 25, 2026). Also the credits given back after a failure.
 *
 *   node scripts/test-ai-usage.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(join(root, 'package.json'))('typescript')
const read = rel => readFileSync(join(root, rel), 'utf8')
function load(rel, stubs = {}) {
  const { outputText } = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, id => stubs[id] ?? {})
  return mod.exports
}

/** A database that answers each read with what `answers` says for the filters it was given, and keeps what is written. */
let rows = [], answers = () => ({ count: 0, data: [] }), writeError = null, wait = 0
const db = {
  from: () => {
    const filters = {}
    const chain = new Proxy({}, {
      get: (_t, name) => {
        if (name === 'then') return (ok, no) => Promise.resolve(answers(filters)).then(a => ({ error: null, ...a })).then(ok, no)
        if (name === 'insert') return async row => { if (wait) await new Promise(r => setTimeout(r, wait)); if (!writeError) rows.push(row); return { error: writeError } }
        return (...args) => { filters[args.length > 1 && name !== 'select' ? args[0] : name] = args.length > 1 && name !== 'select' ? args[1] : args[0]; return chain }
      },
    })
    return chain
  },
}
const usage = load('lib/ai-usage.ts', {
  '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
  '@/lib/admin-account': { adminAccountId: async () => 'admin' },
})
const { AI_CALLS_PER_DAY, AiLimitError, aiCost, checkAiLimits, dailyBudget, recordAiCall, tokensOf } = usage

test('thinking is counted as written, because Google bills it as output', () => {
  assert.deepEqual(tokensOf({ promptTokenCount: 1000, candidatesTokenCount: 200, thoughtsTokenCount: 300 }), { in: 1000, out: 500 })
  assert.deepEqual(tokensOf(undefined), { in: 0, out: 0 })
})

test('a price is the one of its day', () => {
  const call = { model: 'gemini-3.8-flash', in: 1_000_000, out: 1_000_000 }
  assert.equal(aiCost(call, '2026-12-31T23:59:59Z'), 4.5)
  assert.equal(aiCost(call, '2027-01-01T00:00:00Z'), 9) // Google doubles it that day
  assert.equal(aiCost({ ...call, model: 'gemini-3.5-flash-lite' }, '2027-01-01T00:00:00Z'), 2.8)
  assert.equal(aiCost({ ...call, model: null }, '2026-12-25'), 0)
})

test('every model in the chain has a price, and one that is missing takes the dearest', () => {
  const models = [...read('lib/gemini.ts').match(/GEMINI_MODELS: readonly string\[\] = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1])
  for (const model of models) assert.match(read('lib/ai-usage.ts'), new RegExp(`'${model}': \\[`), `${model} has no price in lib/ai-usage.ts`)
  assert.equal(aiCost({ model: 'gemini-9-ultra', in: 1_000_000, out: 0 }, '2026-12-25'), 1.5)
})

test('a row somebody made up can not bend the total', () => {
  for (const bad of [-5, 1e12, '400', null, NaN]) assert.equal(aiCost({ model: 'gemini-3.8-flash', in: bad, out: bad }, '2026-12-25'), 0)
})

const call = { model: 'gemini-3.8-flash', in: 10, out: 5, ms: 900, ok: true }
test('a call is saved under the person it was for, and our own under the admin account', async () => {
  rows = []
  await recordAiCall({ feature: 'caption', userId: 'u1' }, call)
  await recordAiCall({ feature: 'newsletter', userId: null }, call)
  assert.deepEqual(rows.map(r => [r.user_id, r.event_type, r.metadata.feature]), [['u1', 'ai_call', 'caption'], ['admin', 'ai_call', 'newsletter']])
  assert.deepEqual(Object.keys(rows[0].metadata).sort(), ['feature', 'in', 'model', 'ms', 'ok', 'out'], 'nothing asked or answered is kept')
})

test('a record that fails, or never lands, costs the person nothing', async () => {
  writeError = { message: 'down' }
  await recordAiCall({ feature: 'caption', userId: 'u1' }, call)
  writeError = null
  wait = 4000
  const started = Date.now()
  await recordAiCall({ feature: 'caption', userId: 'u1' }, call)
  wait = 0
  assert.ok(Date.now() - started < 2500, 'it stopped waiting')
})

test('an account past its day is stopped, and a feature that takes no credits sooner', async () => {
  const use = { feature: 'SOMA voice', userId: 'u1' }
  answers = () => ({ count: AI_CALLS_PER_DAY - 1 })
  await checkAiLimits(use)
  answers = () => ({ count: AI_CALLS_PER_DAY })
  await assert.rejects(checkAiLimits(use), AiLimitError)
  answers = f => ({ count: f['metadata->>feature'] ? 20 : 20 })
  await checkAiLimits(use)
  await assert.rejects(checkAiLimits({ ...use, perDay: 20 }), /starts again at midnight UTC/)
  await checkAiLimits({ ...use, perDay: 20, userId: null }) // our own work has no owner to limit
})

test('the count starts at midnight UTC and is only that account\u2019s AI calls', async () => {
  let seen
  answers = f => { seen = f; return { count: 0 } }
  await checkAiLimits({ feature: 'caption', userId: 'u1' }, Date.parse('2026-12-25T23:59:00Z'))
  assert.deepEqual([seen.user_id, seen.event_type, seen.created_at], ['u1', 'ai_call', '2026-12-25T00:00:00Z'])
})

test('a limit that can not be read lets the call through', async () => {
  answers = () => ({ error: { message: 'timeout' } })
  await checkAiLimits({ feature: 'caption', userId: 'u1' })
  answers = () => { throw new Error('no network') }
  await checkAiLimits({ feature: 'caption', userId: 'u1' })
})

test('a dollar budget stops every AI call for the day, and is off unless it is a number above zero', async () => {
  for (const off of [undefined, '', '0', '-1', 'lots']) assert.equal(dailyBudget(off), null)
  assert.equal(dailyBudget('2.5'), 2.5)
  process.env.AI_DAILY_BUDGET_USD = '1'
  const spent = n => ({ count: 0, data: Array.from({ length: n }, () => ({ created_at: '2026-12-25T10:00:00Z', metadata: { model: 'gemini-3.8-flash', in: 0, out: 100_000 } })) }) // 37.5 cents each
  try {
    answers = () => spent(2)
    await checkAiLimits({ feature: 'caption', userId: 'u1' })
    answers = () => spent(3)
    await assert.rejects(checkAiLimits({ feature: 'newsletter', userId: null }), AiLimitError)
  } finally {
    delete process.env.AI_DAILY_BUDGET_USD
  }
})

test('credits given back are recorded with what they were for, and a give-back that fails says so', async () => {
  const said = []
  const { deductAiCredits, refundAiCredits } = load('lib/ai-credits.ts', { './usage': { recordUsage: () => {} } })
  const written = []
  let refundError = null
  const client = {
    rpc: async name => name === 'deduct_ai_credits' ? { data: { ok: true, monthly_deduct: 3, earned_deduct: 1, paid_deduct: 0 }, error: null } : { error: refundError },
    from: () => ({ insert: async row => { written.push(row); return { error: null } } }),
  }
  const taken = await deductAiCredits(client, 'u1', 4, 'hashtags')
  await refundAiCredits(client, 'u1', taken)
  assert.deepEqual(written, [{ user_id: 'u1', event_type: 'ai_refund', metadata: { tool: 'hashtags', cost: 4, monthly: 3, earned: 1, paid: 0 } }])
  const real = console.error
  console.error = (...a) => said.push(a.join(' '))
  refundError = { message: 'lock timeout' }
  await refundAiCredits(client, 'u1', taken).finally(() => { console.error = real })
  assert.match(said[0], /4 for hashtags not given back to u1: lock timeout/)
  assert.equal(written.length, 1)
})

test('no route takes credits before it knows there is a key to spend them with, unless it gives them back', () => {
  const walk = dir => readdirSync(join(root, dir)).flatMap(n => { const rel = `${dir}/${n}`; return statSync(join(root, rel)).isDirectory() ? walk(rel) : [rel] })
  for (const f of walk('app/api').filter(f => f.endsWith('/route.ts'))) {
    const src = read(f), taken = src.indexOf('await deductAiCredits('), noKey = src.search(/if \(!apiKey\)/)
    if (taken < 0 || noKey < taken) continue
    assert.match(src.slice(noKey, noKey + 200), /refundAiCredits\(/, `${f} keeps the credits when no key is set`)
  }
})
