#!/usr/bin/env node
/**
 * Tests for X Booster packs (lib/x-posting.ts, lib/x-booster.ts and the X
 * publisher): who may post to X, how a pack is spent and given back, and the
 * screens and routes that have to agree about it.
 *
 *   node scripts/test-x-booster.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = rel => readFileSync(join(root, rel), 'utf8')

// Loads lib/**/*.ts as the app would; stubs replace whatever touches a database.
function load(rel, stubs = {}, cache = new Map()) {
  if (cache.has(rel)) return cache.get(rel).exports
  const { outputText } = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  cache.set(rel, mod)
  const localRequire = (id) => {
    if (stubs[id]) return stubs[id]
    if (id.startsWith('@/lib/')) return load(`lib/${id.slice('@/lib/'.length)}.ts`, stubs, cache)
    if (id.startsWith('./')) return load(`${dirname(rel)}/${id.slice(2)}.ts`, stubs, cache)
    return require(id)
  }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, localRequire)
  return mod.exports
}

const { canPostToX } = load('lib/x-posting.ts')
const { boosterBalanceOf, takeBoosterPost, giveBoosterPostBack } = load('lib/x-booster.ts')

// A database holding one user's booster balance (and the rows publishing reads).
function fakeDb({ balance = 0, readError = false, stealOnce = false } = {}) {
  const state = { balance, steals: stealOnce ? 1 : 0, writes: 0 }
  const account = {
    id: 'acc', access_token: 'token', refresh_token: null,
    expires_at: new Date(Date.now() + 3_600_000).toISOString(), scope: 'tweet.write',
  }
  function from(table) {
    const q = { filters: {}, update: null }
    const run = () => {
      if (table === 'feature_flags') return { data: null, error: null }
      if (table === 'connected_accounts') return { data: account, error: null }
      if (table === 'posts') return { count: 0, error: null }
      assert.equal(table, 'user_settings')
      if (readError) return { data: null, error: { message: 'down' } }
      if (!q.update) return { data: { twitter_booster_balance: state.balance }, error: null }
      // Another publish gets there first, once.
      if (state.steals > 0) { state.steals--; state.balance--; }
      if (q.filters.twitter_booster_balance !== state.balance) return { data: [], error: null }
      state.balance = q.update.twitter_booster_balance
      state.writes++
      return { data: [{ user_id: 'u' }], error: null }
    }
    const builder = {
      select: () => builder,
      update: (values) => { q.update = values; return builder },
      eq: (column, value) => { q.filters[column] = value; return builder },
      is: () => builder, contains: () => builder, gte: () => builder,
      order: () => builder, limit: () => builder,
      maybeSingle: async () => run(),
      then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
    }
    return builder
  }
  return { state, from, auth: { admin: { getUserById: async () => ({ data: { user: { email: 'someone@example.com' } } }) } } }
}

test('Pro and Agency can pick X; Free needs booster posts', () => {
  assert.equal(canPostToX('pro', 0), true)
  assert.equal(canPostToX('agency', null), true)
  assert.equal(canPostToX('free', 0), false)
  assert.equal(canPostToX('free', null), false)
  assert.equal(canPostToX('free', undefined), false)
  assert.equal(canPostToX('free', 1), true)
})

test('a booster post is taken only while there is one', async () => {
  const db = fakeDb({ balance: 2 })
  assert.equal(await takeBoosterPost(db, 'u'), true)
  assert.equal(await takeBoosterPost(db, 'u'), true)
  assert.equal(await takeBoosterPost(db, 'u'), false)
  assert.equal(db.state.balance, 0)
})

test('two publishes at once cannot spend the same booster post', async () => {
  const two = fakeDb({ balance: 2, stealOnce: true })
  assert.equal(await takeBoosterPost(two, 'u'), true)
  assert.equal(two.state.balance, 0)

  const one = fakeDb({ balance: 1, stealOnce: true })
  assert.equal(await takeBoosterPost(one, 'u'), false)
  assert.equal(one.state.balance, 0)
})

test('a failed balance read is not read as zero or as a pack', async () => {
  const db = fakeDb({ balance: 5, readError: true })
  assert.equal(await boosterBalanceOf(db, 'u'), null)
  assert.equal(await takeBoosterPost(db, 'u'), false)
  assert.equal(db.state.writes, 0)
})

test('a booster post can be given back', async () => {
  const db = fakeDb({ balance: 0 })
  await giveBoosterPostBack(db, 'u')
  assert.equal(db.state.balance, 1)
})

// ── the publisher ───────────────────────────────────────────────────────────
function publisher(db, plan = 'free') {
  return load('lib/publish/twitter.ts', {
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/plan': { resolveWorkspacePlan: async () => plan },
  }).publishToTwitter
}

const realFetch = globalThis.fetch
test.afterEach(() => { globalThis.fetch = realFetch })
const answer = (status, body) => { globalThis.fetch = async () => new Response(JSON.stringify(body), { status }) }

test('a Free post to X spends one booster post', async () => {
  const db = fakeDb({ balance: 3 })
  answer(201, { data: { id: 'tweet-1' } })
  assert.equal(await publisher(db)('u', 'hello'), 'tweet-1')
  assert.equal(db.state.balance, 2)
})

test('a post X refuses keeps the booster post', async () => {
  const db = fakeDb({ balance: 3 })
  answer(403, { detail: 'You are not allowed to create a Tweet with duplicate content.' })
  await assert.rejects(publisher(db)('u', 'hello'), /duplicate/)
  assert.equal(db.state.balance, 3)
})

test('Free with no booster posts is told what X takes', async () => {
  const db = fakeDb({ balance: 0 })
  globalThis.fetch = async () => assert.fail('nothing should reach X')
  await assert.rejects(publisher(db)('u', 'hello'), /X Booster/)
})

test('a plan with monthly posts left uses those, not the pack', async () => {
  const db = fakeDb({ balance: 3 })
  answer(201, { data: { id: 'tweet-2' } })
  await publisher(db, 'pro')('u', 'hello')
  assert.equal(db.state.balance, 3)
})

// ── the screens and routes ──────────────────────────────────────────────────
test('every place that offers or accepts X asks the same question', () => {
  for (const file of [
    'app/compose/page.tsx',
    'app/campaigns/page.tsx',
    'app/live-alerts/page.tsx',
    'app/accounts/page.tsx',
    'app/api/posts/create/route.ts',
    'app/api/posts/create-thread/route.ts',
    'app/api/campaigns/route.ts',
    'app/api/live-alerts/route.ts',
    'app/api/live-alerts/[id]/route.ts',
  ]) {
    assert.match(read(file), /canPostToX\(/, file)
  }
})

test('links to the booster packs open the Plan tab', () => {
  // The links say ?tab=plan or ?tab=Plan; the page used to want the capital.
  assert.match(read('app/settings/page.tsx'), /ALL_TABS\.find\(tab => tab\.toLowerCase\(\) === tabFromUrl\)/)
  assert.match(read('app/settings/page.tsx'), /id="x-booster"/)
  assert.match(read('lib/x-posting.ts'), /\/settings\?tab=Plan#x-booster/)
})
