#!/usr/bin/env node
/**
 * A connect started in a client workspace saves the account there.
 *
 * Dec 13, 2026: an X account connected from the "Sacred Shelves" client
 * workspace was saved to the personal workspace, so the client workspace read
 * "Not connected" after every try. Only the Mastodon and Discord callbacks read
 * the workspace the accounts page leaves in `pending_workspace_id`; X, LinkedIn,
 * TikTok, YouTube, Instagram, Facebook, Threads and Pinterest never did.
 *
 *   node scripts/test-connect-workspace.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = (rel) => readFileSync(join(root, rel), 'utf8')

function load(rel) {
  const { outputText } = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
  return mod.exports
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (name === 'route.ts') out.push(p)
  }
  return out
}

const { pendingWorkspaceFor } = load('lib/pending-workspace.ts')

function fakeDb(row, error = null) {
  const calls = []
  const chain = {
    from(t) { calls.push(['from', t]); return chain },
    select(c) { calls.push(['select', c]); return chain },
    eq(c, v) { calls.push(['eq', c, v]); return chain },
    maybeSingle: async () => ({ data: row, error }),
  }
  return { chain, calls }
}
const jar = (value) => ({ get: (n) => (n === 'pending_workspace_id' && value ? { value } : undefined) })

test('no cookie means the personal workspace', async () => {
  const { chain, calls } = fakeDb(null)
  assert.equal(await pendingWorkspaceFor(jar(undefined), chain, 'u1'), null)
  assert.equal(calls.length, 0)
})

test('a client workspace the person owns is used', async () => {
  const { chain, calls } = fakeDb({ id: 'w1', is_personal: false })
  assert.equal(await pendingWorkspaceFor(jar('w1'), chain, 'u1'), 'w1')
  assert.deepEqual(calls.filter((c) => c[0] === 'eq'), [['eq', 'id', 'w1'], ['eq', 'owner_id', 'u1']])
})

test("someone else's workspace, a personal one, or a failed read falls back to personal", async () => {
  assert.equal(await pendingWorkspaceFor(jar('w2'), fakeDb(null).chain, 'u1'), null)
  assert.equal(await pendingWorkspaceFor(jar('w3'), fakeDb({ id: 'w3', is_personal: true }).chain, 'u1'), null)
  assert.equal(await pendingWorkspaceFor(jar('w1'), fakeDb(null, { message: 'boom' }).chain, 'u1'), null)
})

test('every callback that saves a connected account saves its workspace', () => {
  const routes = walk(join(root, 'app', 'api')).filter((p) => {
    const s = readFileSync(p, 'utf8')
    return /callback/.test(p) && /from\('connected_accounts'\)\s*\.insert\(/.test(s)
  })
  assert.ok(routes.length >= 10, `found only ${routes.length} callbacks`)
  const missing = routes
    .filter((p) => {
      const s = readFileSync(p, 'utf8')
      return !/workspace_id:/.test(s) || !/pendingWorkspaceFor|pending_workspace_id|connectorFor\(/.test(s)
    })
    .map((p) => relative(root, p))
  assert.deepEqual(missing, [])
})

test('the accounts page remembers the workspace before any connect', () => {
  const page = read('app/accounts/page.tsx')
  const handler = page.slice(page.indexOf('const handleConnect'))
  const remember = handler.indexOf('rememberConnectWorkspace(activeWorkspace)')
  assert.ok(remember > 0, 'handleConnect must call rememberConnectWorkspace')
  assert.ok(remember < handler.indexOf("window.open('/api/accounts/twitter/connect'"))
  assert.ok(remember < handler.indexOf("'/api/tiktok/auth'"))
})
