#!/usr/bin/env node
/**
 * Which TikTok account a send uses (Dec 14, 2026).
 *
 * getValidAccessToken read "the" TikTok account with .maybeSingle() on the
 * user alone. The day an owner connected a second TikTok in a client
 * workspace, that read errored and every TikTok send for them failed with
 * "Could not read your TikTok connection." It now picks by workspace.
 *
 *   node scripts/test-tiktok-auth-workspace.mjs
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
const read = p => readFileSync(join(root, p), 'utf8')

const src = read('lib/tiktok-auth.ts').replace(/^import .*$/m, '')
const { outputText } = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } })
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, () => ({}))
const { pickTiktokAccount } = mod.exports

const personal = { id: 'p', workspace_id: null }
const client = { id: 'c', workspace_id: 'ws1' }

test('a named workspace gets its own account, and only that', () => {
  assert.equal(pickTiktokAccount([personal, client], 'ws1'), client)
  assert.equal(pickTiktokAccount([personal, client], null), personal)
  assert.equal(pickTiktokAccount([personal], 'ws1'), null)
})

test('no workspace named: a sole account, else the personal one', () => {
  assert.equal(pickTiktokAccount([client]), client)
  assert.equal(pickTiktokAccount([client, personal]), personal)
  assert.equal(pickTiktokAccount([]), null)
})

test('the token read no longer expects one row per user, and sends name the workspace', () => {
  const auth = read('lib/tiktok-auth.ts')
  const fn = auth.slice(auth.indexOf('export async function getValidAccessToken'))
  assert.doesNotMatch(fn.slice(0, fn.indexOf('if (error)')), /maybeSingle|\.single\(/)
  const inngest = read('lib/inngest.ts')
  for (const line of inngest.split('\n').filter(l => l.includes('getValidAccessToken(') && !l.includes('import'))) assert.match(line, /workspace_id/, line)
  assert.match(read('app/api/tiktok/post/route.ts'), /getValidAccessToken\(user\.id, workspace_id/)
})

test('the settle sweep caches tokens per account, and the callback never inserts on a failed lookup', () => {
  const inngest = read('lib/inngest.ts')
  const sweep = inngest.slice(inngest.indexOf('const tokens = new Map'), inngest.indexOf('export const settleTiktokPublishes'))
  assert.match(sweep, /tokens\.get\(tokenKey\)/)
  assert.doesNotMatch(sweep, /tokens\.(get|set)\(row\.user_id/)
  const cb = read('app/api/tiktok/callback/route.ts')
  const lookup = cb.slice(cb.indexOf('// Upsert connected_account'), cb.indexOf('// Plan cap'))
  assert.doesNotMatch(lookup.split("\n").filter(l => !l.trim().startsWith("//")).join("\n"), /maybeSingle/)
  assert.match(lookup, /existingErr/)
})

test('TikTok Studio names its workspace on every call that picks an account', () => {
  const studio = read('app/tiktok/studio/TikTokStudioClient.tsx')
  assert.match(studio, /creator-info\?workspace_id=/)
  assert.ok((studio.match(/workspace_id:\s+accountWs/g) ?? []).length >= 3, 'init-upload, confirm-upload and post send the workspace')
  assert.match(studio, /workspaceId=\{accountWs\}/)
  const info = read('app/api/tiktok/creator-info/route.ts')
  assert.match(info, /pickTiktokAccount\(/)
  assert.match(info, /getValidAccessToken\(user\.id, workspaceId\)/)
  assert.match(read('app/api/tiktok/init-upload/route.ts'), /getValidAccessToken\(user\.id, typeof body\.workspace_id/)
})
