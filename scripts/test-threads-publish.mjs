#!/usr/bin/env node
/**
 * Threads' publish step (lib/publish/threads.ts, publishContainer): a container
 * Threads "cannot find" yet is asked for again, other errors fail at once, and
 * running out of waits leaves a retryable error for the scheduled retry job.
 *
 *   node scripts/test-threads-publish.mjs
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
const stubs = { '@/lib/supabase-admin': { getSupabaseAdmin: () => { throw new Error('no db in tests') } } }
const cache = new Map()
function load(rel) {
  if (cache.has(rel)) return cache.get(rel).exports
  const { outputText } = ts.transpileModule(readFileSync(join(root, rel), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  cache.set(rel, mod)
  const dir = dirname(rel)
  const req = (id) => stubs[id] ?? (id.startsWith('@/lib/') ? load(`lib/${id.slice(6)}.ts`) : id.startsWith('./') ? load(`${dir}/${id.slice(2)}.ts`) : require(id))
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, req)
  return mod.exports
}
const { publishContainer, PUBLISH_RETRY_DELAYS_MS } = load('lib/publish/threads.ts')
const { isRetryablePublishError } = load('lib/publish/retry.ts')

const notFound = { status: 400, body: { error: { message: 'The media with id 18117307625246742 cannot be found.', code: 24 } } }
function mockFetch(answers) {
  const calls = []
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), body: String(init.body) })
    const a = answers[Math.min(calls.length - 1, answers.length - 1)]
    return new Response(JSON.stringify(a.body), { status: a.status ?? 200 })
  }
  return calls
}
const realFetch = globalThis.fetch
test.afterEach(() => { globalThis.fetch = realFetch })

test('a container not found yet is published on the next ask', async () => {
  const waits = []
  const calls = mockFetch([notFound, { body: { id: '999' } }])
  const id = await publishContainer('u1', 'c1', 't', async ms => { waits.push(ms) })
  assert.equal(id, '999')
  assert.equal(calls.length, 2)
  assert.deepEqual(waits, [PUBLISH_RETRY_DELAYS_MS[0]])
  assert.match(calls[0].url, /\/u1\/threads_publish$/)
  assert.match(calls[0].body, /creation_id=c1/)
})

test('still not found after every wait is retryable, not final', async () => {
  const calls = mockFetch([notFound])
  const err = await publishContainer('u1', 'c1', 't', async () => {}).catch(e => e)
  assert.equal(calls.length, PUBLISH_RETRY_DELAYS_MS.length + 1)
  assert.equal(isRetryablePublishError(err), true)
  assert.match(err.message, /cannot be found/)
})

test('any other error fails at once', async () => {
  const calls = mockFetch([{ status: 400, body: { error: { message: 'Text is too long', code: 100 } } }])
  const err = await publishContainer('u1', 'c1', 't', async () => { throw new Error('should not wait') }).catch(e => e)
  assert.equal(calls.length, 1)
  assert.match(err.message, /too long/)
  assert.equal(isRetryablePublishError(err), false)
})

test('the text path waits on its container before publishing', () => {
  const src = readFileSync(join(root, 'lib/publish/threads.ts'), 'utf8')
  const text = src.slice(src.indexOf("media_type: 'TEXT'"))
  assert.ok(text.indexOf('waitForContainer') > -1 && text.indexOf('waitForContainer') < text.indexOf('publishContainer('))
})
