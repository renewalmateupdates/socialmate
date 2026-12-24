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
let answer = { data: [], error: null }
const calls = []
const db = { from: () => { const q = { select: () => q, eq: () => q, order: (...a) => { calls.push(a); return Promise.resolve(answer) } }; return q } }
new Function('module', 'exports', 'require', 'getSupabaseAdmin', outputText)(mod, mod.exports, () => ({}), () => db)
const { pickTiktokAccount, tiktokAccountToKeep, keepTiktokAccount, getValidAccessToken, TIKTOK_ACCOUNT_GONE } = mod.exports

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

// Two TikToks in one workspace, first connected first (Dec 24, 2026). Pro sold
// five per platform while every send used whichever row came back first.
const one = { workspace_id: null, platform_user_id: 'o1' }
const two = { workspace_id: null, platform_user_id: 'o2' }
const theirs = { workspace_id: 'ws1', platform_user_id: 'o3' }

test('a video goes from the account picked for it, and never from another one', () => {
  assert.equal(pickTiktokAccount([one, two, theirs], null), one)
  assert.equal(pickTiktokAccount([one, two, theirs], null, 'o2'), two)
  assert.equal(pickTiktokAccount([one, theirs], null, 'o2'), null)
  // An account in another workspace is not this workspace's to use.
  assert.equal(pickTiktokAccount([one, two, theirs], null, 'o3'), null)
})

test('a scheduled video keeps its account only when there was a choice', () => {
  assert.deepEqual(tiktokAccountToKeep([one, two], null, 'o2'), { openId: 'o2', gone: false })
  assert.deepEqual(tiktokAccountToKeep([one, two], null), { openId: 'o1', gone: false })
  // One account: swapping it for another takes the videos along.
  assert.deepEqual(tiktokAccountToKeep([one, theirs], null, 'o1'), { openId: null, gone: false })
  // The screen showed an account that isn't there any more.
  assert.deepEqual(tiktokAccountToKeep([one], null, 'o2'), { openId: null, gone: true })
  assert.deepEqual(tiktokAccountToKeep([], null, 'o2'), { openId: null, gone: true })
  assert.deepEqual(tiktokAccountToKeep([], null), { openId: null, gone: false })
})

test('a failed read keeps the account asked for', async () => {
  answer = { data: null, error: { message: 'down' } }
  assert.deepEqual(await keepTiktokAccount('u', null, 'o2'), { openId: 'o2', gone: false })
  answer = { data: [one, two], error: null }
  assert.deepEqual(await keepTiktokAccount('u', null, 'o2'), { openId: 'o2', gone: false })
  assert.ok(calls.every(c => c[0] === 'created_at' && c[1].ascending === true), 'first connected first')
})

test('the token belongs to the account named, and a missing one says so', async () => {
  const live = { access_token: 'tok-1', refresh_token: 'r', expires_at: new Date(Date.now() + 3600_000).toISOString() }
  answer = { data: [{ id: '1', ...one, ...live }, { id: '2', ...two, ...live, access_token: 'tok-2' }], error: null }
  assert.deepEqual(await getValidAccessToken('u', null), { ok: true, token: 'tok-1', openId: 'o1' })
  assert.deepEqual(await getValidAccessToken('u', null, 'o2'), { ok: true, token: 'tok-2', openId: 'o2' })
  assert.deepEqual(await getValidAccessToken('u', null, 'o9'), { ok: false, reason: 'account_gone', message: TIKTOK_ACCOUNT_GONE })
  answer = { data: [], error: null }
  assert.equal((await getValidAccessToken('u', null, 'o9')).reason, 'not_connected')
})

test('every send and every status check names the account', () => {
  const inngest = read('lib/inngest.ts')
  for (const line of inngest.split('\n').filter(l => l.includes('getValidAccessToken(') && !l.includes('import'))) assert.match(line, /tiktok_account_open_id\)/, line)
  assert.match(inngest, /TIKTOK_PUBLISHING_COLUMNS = '[^']*tiktok_account_open_id/)
  assert.match(inngest, /tokenKey = `[^`]*tiktok_account_open_id/)
  assert.match(read('app/api/tiktok/publish-status/route.ts'), /getValidAccessToken\(user\.id, row\.workspace_id \?\? null, row\.tiktok_account_open_id\)/)
  const post = read('app/api/tiktok/post/route.ts')
  assert.match(post, /tiktok_account_open_id: kept\.openId/)
  assert.ok(post.indexOf('kept.gone') < post.indexOf('takePackVideo('), 'refused before a pack video is taken')
})

test('Video Studio shows the account it sends, and its Post button follows a change', () => {
  const studio = read('app/tiktok/studio/TikTokStudioClient.tsx').replace(/\r\n/g, '\n')
  assert.equal((studio.match(/open_id:\s+creator\?\.open_id \?\? null/g) ?? []).length, 2, 'schedule and init-upload')
  const handler = studio.slice(studio.indexOf('const handlePost = useCallback'))
  const deps = handler.slice(handler.indexOf('\n  }, ['), handler.indexOf('\n  ])'))
  assert.match(deps, /creator\?\.open_id/, 'without it Post kept sending to the account shown before')
  assert.match(deps, /accountWs/)
  const show = studio.slice(studio.indexOf('const showAccount ='), studio.indexOf('const chooseAccount ='))
  assert.match(show, /setPrivacyLevel\(''\)/, 'the audience is chosen again for the new account')
  assert.match(studio, /accounts\.length > 1 && \(/)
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
  assert.match(info, /tiktokAccountsIn\(/)
  assert.match(info, /getValidAccessToken\(user\.id, workspaceId, account\.platform_user_id\)/)
  assert.match(read('app/api/tiktok/init-upload/route.ts'), /getValidAccessToken\(\s*user\.id,\s*typeof body\.workspace_id[^\n]*\n\s*typeof body\.open_id/)
})
