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
const { summarizeFirstPublish, publishedWithin } = mod.exports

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
