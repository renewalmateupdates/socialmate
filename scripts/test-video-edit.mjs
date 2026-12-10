// The AI Video Editor's rules and its check of Gemini's answer (lib/video-edit.ts).
// Run: node scripts/test-video-edit.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const src = fs.readFileSync('lib/video-edit.ts', 'utf8')
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
const mod = { exports: {} }
new Function('module', 'exports', 'require', js)(mod, mod.exports, require)
const V = mod.exports

test('prices and sizes', () => {
  assert.equal(V.VIDEO_EDIT_PRICE, '$5')
  assert.equal(V.VIDEO_EDIT_PACK_PRICE, '$1.99')
  assert.equal(V.VIDEO_EDIT_PLAN.editsPerMonth, 40)
  assert.equal(V.VIDEO_EDIT_PACK.edits, 20)
})

test('allowance: month first, then top-ups, nothing without either', () => {
  assert.deepEqual(V.editAllowance(true, 0, 0, 0), { allowed: true, source: 'month', monthLeft: 40, packLeft: 0 })
  assert.equal(V.editAllowance(true, 40, 1, 0).source, 'pack')
  assert.equal(V.editAllowance(true, 40, 1, 20).allowed, false)
  assert.equal(V.editAllowance(false, 0, 0, 0).allowed, false)
  assert.equal(V.editAllowance(false, 0, 2, 25).packLeft, 15)
  assert.equal(V.editAllowance(false, 99, 0, 0).monthLeft, 0)
})

test('cuts are clamped, merged and turned into what is kept', () => {
  const p = V.parseEditPlan({ cuts: [
    { start: 0, end: 2, reason: 'silent intro' },
    { start: 1.5, end: 3 },
    { start: 55, end: 70 },
    { start: 10, end: 10.1 },
    { start: 'x', end: 5 },
  ] }, 60)
  assert.deepEqual(p.cuts.map(c => [c.start, c.end]), [[0, 3], [55, 60]])
  assert.deepEqual(p.keep, [{ start: 3, end: 55 }])
  assert.equal(V.keptDuration(p.keep), 52)
})

test('a plan that cuts everything keeps the whole video', () => {
  const p = V.parseEditPlan({ cuts: [{ start: 0, end: 30 }] }, 30)
  assert.deepEqual(p.keep, [{ start: 0, end: 30 }])
  assert.deepEqual(p.cuts, [])
})

test('prose, fences and junk never throw', () => {
  assert.deepEqual(V.parseEditPlan('Sure! Here you go', 10).keep, [{ start: 0, end: 10 }])
  const fenced = V.parseEditPlan('```json\n{"cuts":[{"start":0,"end":1}],"hook":"Hi"}\n```', 10)
  assert.equal(fenced.hook, 'Hi')
  assert.deepEqual(fenced.keep, [{ start: 1, end: 10 }])
  for (const junk of [null, 42, [], { cuts: 'no' }, { captions: [null, { text: 5 }] }]) V.parseEditPlan(junk, 10)
})

test('captions are trimmed, timed inside the video and sorted', () => {
  const p = V.parseEditPlan({ captions: [
    { start: 5, end: 6, text: '  second  ' },
    { start: 1, end: 2, text: 'first' },
    { start: 8, end: 20, text: 'past the end' },
    { start: 3, end: 4, text: '' },
  ] }, 10)
  assert.deepEqual(p.captions.map(c => c.text), ['first', 'second', 'past the end'])
  assert.equal(p.captions[2].end, 10)
  assert.equal(V.captionAt(p.captions, 5.5), 'second')
  assert.equal(V.captionAt(p.captions, 4.5), '')
})

test('finished time maps back to the source across cuts', () => {
  const keep = [{ start: 2, end: 5 }, { start: 10, end: 12 }]
  assert.equal(V.sourceTimeAt(keep, 0), 2)
  assert.equal(V.sourceTimeAt(keep, 3.5), 10.5)
  assert.equal(V.sourceTimeAt(keep, 5), null)
})

test('fuzz: keep is always inside the video, ordered and non-overlapping', () => {
  let seed = 7
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  for (let i = 0; i < 2000; i++) {
    const duration = 1 + rand() * 180
    const cuts = Array.from({ length: Math.floor(rand() * 8) }, () => ({ start: rand() * 220 - 20, end: rand() * 220 - 20 }))
    const { keep } = V.parseEditPlan({ cuts }, duration)
    assert.ok(keep.length > 0)
    let at = 0
    for (const k of keep) {
      assert.ok(k.start >= at - 1e-9 && k.end <= duration + 1e-9 && k.end - k.start >= V.MIN_PIECE_S - 1e-9)
      at = k.end
    }
  }
})

test('the analysis route checks the allowance before calling Gemini and gives a failed edit back', () => {
  const route = fs.readFileSync('app/api/video-edit/analyze/route.ts', 'utf8')
  const reserve = route.indexOf('reserveVideoEdit(')
  assert.ok(reserve > 0 && reserve < route.indexOf('uploadFile('), 'allowance after the Gemini upload')
  assert.match(route, /release\(\)/)
  assert.match(route, /parseEditPlan\(/)
})
