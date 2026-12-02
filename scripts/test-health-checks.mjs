#!/usr/bin/env node
/**
 * Tests for lib/health-checks.ts, which decides what /api/admin/health calls
 * broken.
 *
 * Pinterest declined SocialMate's application, but its row (two environment
 * variables that will never be set) made `ok` false and `brokenCount` 1 on every
 * call. A check that is always red is read past, so a missing Stripe or Gemini
 * key would have looked like the usual Pinterest line. A platform that declined
 * is now listed with a note and never counted (Dec 1, 2026).
 *
 *   node scripts/test-health-checks.mjs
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

const mod = { exports: {} }
new Function('module', 'exports', 'require', ts.transpileModule(read('lib/health-checks.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(mod, mod.exports, require)
const { CHECKS, evaluateChecks } = mod.exports

const DECLINED = ['Pinterest', 'Reddit']
const allVars = CHECKS.flatMap(c => c.vars)
const without = (...names) => name => !names.includes(name)
const row = (features, name) => features.find(f => f.feature === name)

test('a deploy with every key set has nothing broken', () => {
  const { broken, features } = evaluateChecks(() => true, DECLINED)
  assert.deepEqual(broken, [])
  assert.equal(features.length, CHECKS.length)
  assert.ok(features.every(f => f.ok && f.missing.length === 0 && !f.breaks && !f.expected))
})

test('a platform that declined SocialMate is listed with a note, not counted as broken', () => {
  const pinterest = CHECKS.find(c => c.feature === 'Pinterest')
  assert.ok(pinterest, 'the Pinterest row is what this test is about')
  const { broken, features } = evaluateChecks(without(...pinterest.vars), DECLINED)
  assert.deepEqual(broken, [], 'the healthy state is brokenCount 0')
  const r = row(features, 'Pinterest')
  assert.equal(r.ok, false)
  assert.deepEqual(r.missing, pinterest.vars)
  assert.match(r.expected, /declined SocialMate's application/)
  assert.equal(r.breaks, undefined, 'nothing is breaking: the platform is not available')
})

test('once a platform is no longer declined, its missing keys alarm again', () => {
  const pinterest = CHECKS.find(c => c.feature === 'Pinterest')
  const { broken } = evaluateChecks(without(...pinterest.vars), ['Reddit'])
  assert.deepEqual(broken.map(b => b.feature), ['Pinterest'])
  assert.equal(broken[0].breaks, 'Pinterest connect')
  assert.equal(broken[0].expected, undefined)
})

test('a real missing key is still broken, and listed before everything else', () => {
  const { broken, features } = evaluateChecks(without('STRIPE_WEBHOOK_SECRET', 'PINTEREST_CLIENT_ID'), DECLINED)
  assert.deepEqual(broken.map(b => b.feature), ['Stripe'])
  assert.deepEqual(broken[0].missing, ['STRIPE_WEBHOOK_SECRET'])
  assert.equal(broken[0].breaks, 'checkout and every plan change')
  assert.equal(features[0].feature, 'Stripe', 'broken first')
  assert.equal(features.length, CHECKS.length, 'nothing is dropped from the list')
})

test('a declined platform never hides a different feature that is missing keys', () => {
  const { broken } = evaluateChecks(without(...allVars), DECLINED)
  const names = broken.map(b => b.feature)
  assert.equal(names.includes('Pinterest'), false)
  assert.deepEqual(names, CHECKS.map(c => c.feature).filter(f => !DECLINED.includes(f)))
})

test('the match is on the feature name, so a renamed row alarms instead of hiding', () => {
  const checks = [{ feature: 'Pinterest boards', vars: ['PIN_KEY'], breaks: 'boards' }]
  const { broken } = evaluateChecks(() => false, DECLINED, checks)
  assert.deepEqual(broken.map(b => b.feature), ['Pinterest boards'])
})

test('a fallback chain is fine with one variable and reports nothing missing', () => {
  const gemini = CHECKS.find(c => c.feature === 'AI (Gemini)')
  assert.ok(gemini.anyOf)
  const onlyOne = evaluateChecks(name => name === 'GOOGLE_AI_API_KEY' || !gemini.vars.includes(name), DECLINED)
  assert.deepEqual(onlyOne.broken, [])
  assert.deepEqual(row(onlyOne.features, 'AI (Gemini)').missing, [])
  const none = evaluateChecks(without(...gemini.vars), DECLINED)
  assert.deepEqual(none.broken.map(b => b.feature), ['AI (Gemini)'])
  assert.deepEqual(none.broken[0].missing, gemini.vars)
})

test('only variable names come back, never a value', () => {
  const { features } = evaluateChecks(without('RESEND_API_KEY'), DECLINED)
  const text = JSON.stringify(features)
  assert.match(text, /RESEND_API_KEY/)
  for (const r of features) assert.deepEqual(Object.keys(r).filter(k => !['feature', 'ok', 'missing', 'breaks', 'expected'].includes(k)), [])
})

test('the route uses it with the one list of declined platforms, and keeps no list of its own', () => {
  const route = read('app/api/admin/health/route.ts')
  assert.match(route, /import \{ DECLINED_PLATFORM_NAMES \} from '@\/lib\/site-facts'/)
  assert.match(route, /evaluateChecks\(present, DECLINED_PLATFORM_NAMES\)/)
  assert.match(route, /ok: broken\.length === 0 && gemini\.ok/)
  const code = route.replace(/\/\/.*$/gm, '')
  assert.doesNotMatch(code, /\bCHECKS\b/, 'the route builds its own list again')
  assert.doesNotMatch(code, /results\.filter\(r => !r\.ok\)/, 'the route counts a declined platform as broken')
  const facts = read('lib/site-facts.ts').match(/DECLINED_PLATFORM_NAMES: string\[\] = \[([^\]]*)\]/)
  assert.ok(facts, 'DECLINED_PLATFORM_NAMES is a literal list in lib/site-facts.ts')
  assert.match(facts[1], /'Pinterest'/)
})
