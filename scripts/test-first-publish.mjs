#!/usr/bin/env node
/**
 * First publish within 24 hours (lib/first-publish.ts) and its wiring into
 * /admin/funnel.
 *
 *   node scripts/test-first-publish.mjs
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
const { outputText } = ts.transpileModule(read('lib/first-publish.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
const { summarizeFirstPublish, publishedWithin, firstActionOf } = mod.exports

const NOW = Date.parse('2026-12-10T12:00:00Z')
const h = n => new Date(NOW - n * 3_600_000).toISOString()

test('a post inside the first day counts, one after it only counts as ever', () => {
  const signups = [
    { userId: 'a', createdAt: h(48), landing: '/for/tiktok-creators' },
    { userId: 'b', createdAt: h(48), landing: '/for/tiktok-creators' },
    { userId: 'c', createdAt: h(48), landing: '/' },
  ]
  const first = new Map([['a', h(47)], ['b', h(10)]])
  const s = summarizeFirstPublish(signups, first, NOW)
  assert.equal(s.signups, 3)
  assert.equal(s.within24h, 1)
  assert.equal(s.ever, 2)
  assert.deepEqual(s.byLanding[0], { label: '/for/tiktok-creators', signups: 2, within24h: 1, ever: 2 })
})

test('signups younger than a day are left out of the rate', () => {
  const s = summarizeFirstPublish([{ userId: 'n', createdAt: h(3) }], new Map(), NOW)
  assert.equal(s.signups, 0)
  assert.equal(s.tooRecent, 1)
})

test('the first hour is counted apart, and people are grouped by what they came to do', () => {
  const actions = firstActionOf([
    { user_id: 'a', event_type: 'funnel_onboarding_started' }, { user_id: 'a', event_type: 'funnel_connect_succeeded' }, { user_id: 'a', event_type: 'funnel_bio_page_saved' },
    { user_id: 'b', event_type: 'funnel_bio_page_saved' }, { user_id: 'b', event_type: 'funnel_connect_succeeded' },
    { user_id: 'c', event_type: 'funnel_clip_recording_opened' },
  ])
  assert.deepEqual(Object.fromEntries(actions), { a: 'Connected an account', b: 'Saved a Link in Bio page', c: 'Made clips' })
  const signups = ['a', 'b', 'c', 'd'].map(userId => ({ userId, createdAt: h(48), action: actions.get(userId) }))
  const s = summarizeFirstPublish(signups, new Map([['a', h(47.5)], ['b', h(40)]]), NOW)
  assert.deepEqual([s.within1h, s.within24h], [1, 2])
  assert.deepEqual(s.byAction.map(g => [g.label, g.within24h, g.signups]).sort(), [['Connected an account', 1, 1], ['Made clips', 0, 1], ['None of these', 0, 1], ['Saved a Link in Bio page', 1, 1]])
})

test('no first post is never within the day', () => {
  assert.equal(publishedWithin(h(30), undefined, 24), false)
  assert.equal(publishedWithin(h(30), h(5), 24), false)
  assert.equal(publishedWithin(h(30), h(29), 24), true)
})

test('the funnel route and page carry it', () => {
  assert.match(read('app/api/admin/funnel/route.ts'), /summarizeFirstPublish\(windowSignups, facts\.firstPublishedAt\)/)
  assert.match(read('lib/admin-metrics.ts'), /firstPublishedAt,/)
  assert.match(read('app/admin/funnel/page.tsx'), /First post within 24 hours of signing up/)
})
