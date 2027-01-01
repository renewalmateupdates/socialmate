#!/usr/bin/env node
/**
 * Weekly sign-up groups read at the same age (lib/signup-groups.ts) and their
 * place on /admin/funnel.
 *
 *   node scripts/test-signup-groups.mjs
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
const { outputText } = ts.transpileModule(read('lib/signup-groups.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
const { groupSignups, isOwnAction, isScheduling, sourceOf, weekOf, GROUP_WEEKS, NO_SOURCE } = mod.exports

const NOW = Date.parse('2026-12-31T12:00:00Z') // a Thursday
const ago = d => new Date(NOW - d * 86_400_000).toISOString()
const ev = (user_id, event_type, days, metadata = null) => ({ user_id, event_type: `funnel_${event_type}`, metadata, created_at: ago(days) })
const total = (r, key) => r.weeks.reduce((n, w) => n + w[key], 0)

test('a first post planned for next week counts as scheduled, not as published', () => {
  const r = groupSignups([{ id: 'a', created_at: ago(20) }], [ev('a', 'post_scheduled', 19)], new Map([['a', ago(8)]]), NOW)
  assert.deepEqual([total(r, 'ready'), total(r, 'scheduled'), total(r, 'published')], [1, 1, 0])
})

test('nobody is counted at a step before they have had the time to reach it', () => {
  const r = groupSignups(
    [{ id: 'new', created_at: ago(3) }, { id: 'mid', created_at: ago(10) }],
    [ev('new', 'connect_succeeded', 2.9), ev('new', 'post_scheduled', 2.8), ev('mid', 'post_scheduled', 1)],
    new Map([['new', ago(2)]]), NOW)
  assert.equal(total(r, 'signups'), 2)
  assert.deepEqual([total(r, 'ready'), total(r, 'connected'), total(r, 'scheduled'), total(r, 'published')], [1, 0, 0, 0])
  assert.deepEqual([total(r, 'returnReady'), total(r, 'returned')], [0, 0])
})

test('a batch going out by itself is not someone coming back', () => {
  const batch = [ev('a', 'post_scheduled', 29), ev('a', 'post_published', 20, { source: 'scheduled' }), ev('a', 'tiktok_post_done', 19, { mode: 'scheduled_fire' }), ev('a', 'post_published', 19, { source: 'tiktok_studio' })]
  const people = [{ id: 'a', created_at: ago(30) }]
  assert.equal(total(groupSignups(people, batch, new Map(), NOW), 'returned'), 0)
  for (const own of [ev('a', 'post_scheduled', 20), ev('a', 'post_published', 20), ev('a', 'tiktok_post_done', 20, { mode: 'drafts' })]) {
    assert.equal(total(groupSignups(people, [...batch, own], new Map(), NOW), 'returned'), 1, own.event_type)
  }
  // Day 15 on is a later week than the one being read.
  assert.equal(total(groupSignups(people, [...batch, ev('a', 'post_scheduled', 14)], new Map(), NOW), 'returned'), 0)
  assert.equal(isScheduling(ev('a', 'tiktok_post_done', 1, { mode: 'schedule' })), true)
  assert.equal(isOwnAction(ev('a', 'connect_succeeded', 1)), false)
})

test('weeks start on Monday, are all listed newest first, and keep where people came from', () => {
  assert.equal(weekOf(Date.parse('2026-12-28T00:00:00Z')), '2026-12-28')
  assert.equal(weekOf(Date.parse('2026-12-27T23:59:59Z')), '2026-12-21')
  const r = groupSignups(
    [{ id: 'a', created_at: ago(1) }, { id: 'b', created_at: ago(1) }, { id: 'c', created_at: ago(1) }, { id: 'old', created_at: ago(200) }],
    [ev('a', 'signup_completed', 1, { referrer_host: 'www.reddit.com' }), ev('b', 'signup_completed', 1, { utm_source: 'chatgpt.com' })],
    new Map(), NOW)
  assert.equal(r.weeks.length, GROUP_WEEKS)
  assert.equal(r.weeks[0].label, '2026-12-28')
  assert.equal(total(r, 'signups'), 3)
  assert.deepEqual(r.weeks[0].sources.map(s => s.label).sort(), ['(not recorded)', 'chatgpt', 'reddit'])
})

test('a source has one name however it was recorded', () => {
  for (const [meta, want] of [
    [{ referrer_host: 'old.reddit.com' }, 'reddit'], [{ referrer_host: 'com.reddit.frontpage' }, 'reddit'], [{ utm_source: 'Reddit' }, 'reddit'],
    [{ referrer_host: 'www.google.co.uk' }, 'google'], [{ referrer_host: 'notreddit.com' }, 'notreddit.com'], [{}, NO_SOURCE], [null, NO_SOURCE],
  ]) assert.equal(sourceOf(meta), want)
})

test('the funnel route leaves our own accounts out and the page says what each number is out of', () => {
  const route = read('app/api/admin/funnel/route.ts')
  assert.match(route, /groupSignups\(customers,/)
  assert.match(route, /GROUP_EVENTS/)
  const page = read('app/admin/funnel/page.tsx')
  for (const key of ['g.ready', 'g.returnReady', 'overflow-x-auto']) assert.ok(page.includes(key), key)
})
