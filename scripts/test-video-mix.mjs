#!/usr/bin/env node
/**
 * The finished video's sound (lib/video/mix.ts): the video's own, turned down
 * under a voice, and every recording at its place.
 *
 *   node scripts/test-video-mix.mjs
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
function load(rel) {
  const { outputText } = ts.transpileModule(readFileSync(join(root, rel), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
  return mod.exports
}
const M = load('lib/video/mix.ts')
const ones = n => new Float32Array(n).fill(1)
const voice = (at, seconds, rate = 100) => ({ at, gain: 1, sampleRate: rate, channels: [Float32Array.from({ length: seconds * rate }, (_, i) => i / rate)] })

test('a recording lands at its place, trims and all', () => {
  const [a] = M.placeVoices([{ start: 0, end: 10 }], [voice(4, 2)])
  assert.equal(a.at, 4)
  // Trimmed to begin at 5: the recording that started at 4 is already a second in.
  const [b] = M.placeVoices([{ start: 5, end: 10 }], [voice(4, 2)])
  assert.equal(b.at, 0)
  assert.equal(b.channels[0].length, 100)
  assert.ok(Math.abs(b.channels[0][0] - 1) < 1e-6)
  // After a cut, everything moves up by what was cut.
  const [c] = M.placeVoices([{ start: 0, end: 2 }, { start: 6, end: 10 }], [voice(7, 1)])
  assert.equal(c.at, 3)
  assert.deepEqual(M.placeVoices([{ start: 0, end: 2 }], [voice(5, 1)]), [])
})

test('samples are added where they belong, at any sample rate, and never outside', () => {
  const out = [new Float32Array(10), new Float32Array(10)]
  M.addSamples(out, 7, 100, [ones(6)], 100, () => 0.5)
  assert.deepEqual(Array.from(out[0]), [0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5])
  assert.deepEqual(Array.from(out[1]), Array.from(out[0]), 'one channel plays in both ears')
  const early = [new Float32Array(4)]
  M.addSamples(early, -2, 100, [Float32Array.from([1, 2, 3, 4])], 100, () => 1)
  assert.deepEqual(Array.from(early[0]), [3, 4, 0, 0])
  const slow = [new Float32Array(8)]
  M.addSamples(slow, 0, 200, [Float32Array.from([0, 1, 2, 3])], 100, () => 1)
  assert.deepEqual(Array.from(slow[0]), [0, 0.5, 1, 1.5, 2, 2.5, 3, 3])
})

test('pieces joined end to end equal the whole', () => {
  // The renderer mixes ten seconds at a time. A seam would be a click.
  const input = Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 7))
  const whole = [new Float32Array(1000)]
  M.addSamples(whole, 13, 100, [input], 100, i => i / 1000)
  const parts = []
  for (let from = 0; from < 1000; from += 170) {
    const n = Math.min(170, 1000 - from), piece = [new Float32Array(n)]
    M.addSamples(piece, 13 - from, 100, [input], 100, i => (i + from) / 1000)
    parts.push(...piece[0])
  }
  assert.deepEqual(parts, Array.from(whole[0]))
})

test('the video dips while someone talks, and slides rather than jumps', () => {
  const spans = [{ start: 2, end: 4 }]
  assert.equal(M.talking(spans, 0), 0)
  assert.equal(M.talking(spans, 3), 1)
  assert.ok(M.talking(spans, 2) > 0.999)
  assert.equal(M.talking(spans, 6), 0)
  const half = M.talking(spans, 4 + M.DUCK_FADE_S / 2)
  assert.ok(half > 0.45 && half < 0.55)
  assert.equal(M.talking([], 3), 0)
})

test('loud sums bend instead of crackling', () => {
  assert.equal(M.soften(0.5), 0.5)
  assert.equal(M.soften(-0.9), -0.9)
  for (const x of [0.95, 1.2, 3, -5]) { const y = M.soften(x); assert.ok(Math.abs(y) <= 1 && Math.abs(y) > 0.9 && Math.sign(y) === Math.sign(x)) }
})

test('nothing records a second volume on top of the first', () => {
  const src = readFileSync(join(root, 'app/tiktok/studio/TikTokStudioClient.tsx'), 'utf8')
  assert.doesNotMatch(src, /gain\.gain\.value = volume/)
  assert.doesNotMatch(src, /Preview only/)
})
