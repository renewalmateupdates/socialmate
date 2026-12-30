#!/usr/bin/env node
// The day 1 nudge names the step someone is on (lib/day1-nudge.ts), and the
// onboarding sequence uses it.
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
const { outputText } = ts.transpileModule(read('lib/day1-nudge.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
const { day1Nudge } = mod.exports

test('nothing connected: connect, on the platform they clicked', () => {
  const n = day1Nudge({ connected: [], clickedPlatform: 'bluesky' })
  assert.equal(n.step, 'connect')
  assert.equal(n.path, '/accounts?from=day1')
  assert.match(n.subject, /Bluesky/)
})

test('nothing connected, TikTok lead: TikTok Studio', () => {
  const n = day1Nudge({ connected: [], tiktokLead: true })
  assert.equal(n.path, '/tiktok/studio?from=day1')
  assert.match(n.cta, /TikTok/)
})

test('nothing connected, no hint: a plain connect', () => {
  const n = day1Nudge({ connected: [], clickedPlatform: 'myspace' })
  assert.equal(n.path, '/accounts?from=day1')
  assert.doesNotMatch(n.subject, /undefined|null|myspace/i)
})

test('connected: the first post, in Studio when TikTok is all they have', () => {
  assert.equal(day1Nudge({ connected: ['tiktok'] }).path, '/tiktok/studio?from=day1')
  assert.equal(day1Nudge({ connected: ['tiktok', 'bluesky'] }).path, '/compose?from=day1')
  assert.equal(day1Nudge({ connected: ['bluesky'] }).step, 'post')
})

test('a refused first post: what stopped it, not "write your first post"', () => {
  const n = day1Nudge({ connected: ['telegram'], refused: { platform: 'telegram', reason: 'Telegram: Bot was kicked from the chat.' } })
  assert.equal(n.step, 'fix')
  assert.equal(n.path, '/queue?from=day1')
  assert.match(n.title, /Telegram/)
  assert.match(n.message, /Bot was kicked.*press Retry/)
  assert.doesNotMatch(JSON.stringify(n), /first post is waiting|undefined|null/)
  // The email is HTML: a platform's own words stay out of it.
  assert.doesNotMatch(n.body, /kicked/)
  const t = day1Nudge({ connected: ['tiktok'], refused: { platform: 'tiktok', reason: null } })
  assert.equal(t.path, '/tiktok/studio?from=day1')
  assert.doesNotMatch(JSON.stringify(t), /Retry|undefined|null/)
  assert.equal(day1Nudge({ connected: [], refused: { platform: 'telegram' } }).step, 'connect')
})

test('the onboarding sequence uses it and counts TikTok Studio posts', () => {
  const src = read('lib/inngest.ts')
  const day1 = src.slice(src.indexOf("step.run('send-day1-nudge'"), src.indexOf("step.sleep('wait-3-days'"))
  assert.match(day1, /day1Nudge\(/)
  assert.match(day1, /tiktok_posts/)
  assert.match(day1, /connected_accounts/)
  assert.match(day1, /refused: failedOn/)
  assert.match(day1, /'partial'/)
  assert.match(day1, /hasOptedOut/)
  assert.doesNotMatch(day1, /href="\$\{appUrl\}\/compose"/)
})
