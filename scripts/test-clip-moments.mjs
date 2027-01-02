#!/usr/bin/env node
/**
 * Finding moments in a recording (lib/clips/moments.ts), against made-up sound
 * where the right answer is known.
 *
 *   node scripts/test-clip-moments.mjs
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
const { outputText } = ts.transpileModule(readFileSync(join(root, 'lib/clips/moments.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
const M = mod.exports

let seed = 11
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
const RATE = 4000

/** Speech-like noise at `quiet`, with louder stretches. */
function recording(seconds, quiet, louder = []) {
  const reader = new M.SoundReader()
  for (let from = 0; from < seconds; from += 7) {
    const len = Math.min(7, seconds - from), piece = new Float32Array(Math.round(len * RATE))
    for (let i = 0; i < piece.length; i++) {
      const t = from + i / RATE
      const hit = louder.find(l => t >= l.at && t < l.at + l.for)
      const amp = (hit ? hit.level : quiet) * (0.55 + 0.45 * Math.sin(t * 2 * Math.PI * (hit?.rate ?? 3)))
      piece[i] = amp * (rnd() * 2 - 1)
    }
    reader.push(piece, RATE)
  }
  return reader.finish()
}

test('finds the loud moments, and only those', () => {
  const louder = [{ at: 200, for: 4, level: 0.6 }, { at: 700, for: 6, level: 0.5 }, { at: 1300, for: 3, level: 0.7 }]
  const s = recording(1800, 0.05, louder)
  assert.ok(Math.abs(s.seconds - 1800) < 0.01)
  const found = M.findMoments(s, { length: 30 })
  assert.equal(found.length, 3, JSON.stringify(found.map(f => [f.peak, f.score])))
  for (const l of louder) {
    const m = found.find(f => f.peak >= l.at - 1 && f.peak <= l.at + l.for)
    assert.ok(m, `nothing at ${l.at}`)
    assert.ok(m.start < l.at - 8, 'the clip shows what led up to it')
    assert.ok(m.end > l.at + l.for, 'and the whole of it')
    assert.ok(m.reasons.length > 0)
  }
})

test('a clip does not open or close on silence', () => {
  // Nobody speaks from 60 s to 100 s, then a story starts and ends in a shout.
  const quarter = t => t < 60 ? -30 : t < 100 ? -60 : t < 112 ? -28 : t < 116 ? -8 : t < 150 ? -29 : t < 170 ? -60 : -30
  const n = 300 * 4, level = Float32Array.from({ length: n }, (_, i) => quarter(i / 4) + (rnd() - 0.5) * 2)
  const [m] = M.findMoments({ level, bursts: new Float32Array(n), seconds: 300 }, { length: 30 })
  assert.ok(m.peak >= 111 && m.peak <= 116)
  assert.ok(m.start >= 99.5 && m.start <= 100, `opens at ${m.start}`)
  assert.ok(m.end > 122 && m.end - m.start > 25 && m.end - m.start < 45, `${m.start} to ${m.end}`)
  // The same at the end: what follows the shout is silence.
  const cut = Float32Array.from({ length: n }, (_, i) => (i / 4 < 112 ? -29 : i / 4 < 116 ? -8 : i / 4 < 200 ? -60 : -30) + (rnd() - 0.5) * 2)
  const [e] = M.findMoments({ level: cut, bursts: new Float32Array(n), seconds: 300 }, { length: 30 })
  assert.ok(e.end >= 116 && e.end <= 118.5, `closes at ${e.end}`)
  assert.ok(e.start < 104, 'and still shows what led up to it')
})

test('a flat recording has no moments to invent', () => {
  assert.deepEqual(M.findMoments(recording(900, 0.1)), [])
  assert.deepEqual(M.findMoments(recording(300, 0)), [])
  assert.deepEqual(M.findMoments({ level: new Float32Array(0), bursts: new Float32Array(0), seconds: 0 }), [])
})

test('loud is judged against what is around it', () => {
  // The second half is a louder game. A shout in the quiet half still counts.
  const reader = recording(1200, 0.03, [{ at: 300, for: 3, level: 0.25 }, { at: 600, for: 600, level: 0.3 }])
  const found = M.findMoments(reader, { length: 30 })
  assert.ok(found.some(f => f.peak >= 299 && f.peak <= 304))
})

test('clips stay inside the recording, never overlap much, and keep their length', () => {
  for (const length of M.CLIP_LENGTHS) {
    const louder = Array.from({ length: 30 }, (_, i) => ({ at: 5 + i * 39 + rnd() * 20, for: 1 + rnd() * 9, level: 0.2 + rnd() * 0.6 }))
    const s = recording(1200, 0.04, louder)
    const found = M.findMoments(s, { length })
    assert.ok(found.length >= 5)
    assert.ok(found.length <= 12)
    const inOrder = found.slice().sort((a, b) => a.start - b.start)
    for (let i = 0; i < inOrder.length; i++) {
      const m = inOrder[i]
      assert.ok(m.start >= 0 && m.end <= s.seconds && m.end - m.start >= M.MIN_CLIP_S)
      assert.ok(m.end - m.start <= length * 1.35 + 5, `${m.end - m.start} for ${length}`)
      assert.ok(m.score >= 1 && m.score <= 99)
      if (i) assert.ok(inOrder[i - 1].peak < m.peak && m.peak - inOrder[i - 1].peak >= length * 0.85)
    }
    for (let i = 1; i < found.length; i++) assert.ok(found[i - 1].score >= found[i].score, 'strongest first')
  }
})

test('pieces of any size read the same', () => {
  const all = Float32Array.from({ length: RATE * 20 }, (_, i) => Math.sin(i / 9) * (i > RATE * 9 && i < RATE * 11 ? 0.8 : 0.05))
  const one = new M.SoundReader(); one.push(all, RATE)
  const many = new M.SoundReader()
  for (let i = 0; i < all.length;) { const n = 1 + Math.floor(rnd() * 3000); many.push(all.subarray(i, i + n), RATE); i += n }
  const a = one.finish(), b = many.finish()
  assert.deepEqual(Array.from(a.level), Array.from(b.level))
  assert.equal(a.level.length, 80)
})

test('times do not drift at 44.1 kHz', () => {
  const r = new M.SoundReader(), sec = new Float32Array(44100)
  for (let s = 0; s < 600; s++) r.push(s === 599 ? sec.map(() => 0.5) : sec, 44100)
  const { level } = r.finish()
  assert.equal(level.length, 2400)
  assert.ok(level[2395] < -50 && level[2396] > -10)
})

test('three hours takes a moment, not a minute', () => {
  const n = 3 * 3600 * 4
  const level = Float32Array.from({ length: n }, () => -35 + rnd() * 6), bursts = Float32Array.from({ length: n }, () => Math.floor(rnd() * 2))
  for (let i = 0; i < 40; i++) { const at = Math.floor(rnd() * (n - 40)); for (let j = 0; j < 12; j++) level[at + j] = -10 }
  const t = performance.now()
  const found = M.findMoments({ level, bursts, seconds: n / 4 }, { length: 30 })
  assert.equal(found.length, 12)
  assert.ok(performance.now() - t < 4000, `${Math.round(performance.now() - t)} ms`)
})

test('a clip can be trimmed, and stays a clip', () => {
  assert.deepEqual(M.trimClip({ start: 10, end: 40 }, 'start', 39.9, 100), { start: 37, end: 40 })
  assert.deepEqual(M.trimClip({ start: 10, end: 40 }, 'end', 500, 100), { start: 10, end: 100 })
  assert.deepEqual(M.trimClip({ start: 10, end: 40 }, 'end', 900, 5000), { start: 10, end: 190 })
  const own = M.ownMoment(2, 30, 20)
  assert.ok(own.start === 0 && own.end === 20)
  assert.equal(M.bars({ level: Float32Array.from([-60, -4]), bursts: new Float32Array(2), seconds: 0.5 }, 0, 0.5, 2).map(x => Math.round(x * 10)).join(), '0,10')
})

test('a short video is one clip already, and a long one opens near its start', () => {
  for (const seconds of [3, 24.4, 45, 60]) {
    const m = M.firstMoment(30, seconds)
    assert.deepEqual([m.id, m.start, m.end], [M.WHOLE_ID, 0, seconds], 'all of it, whatever length is chosen')
  }
  const long = M.firstMoment(30, 61)
  assert.notEqual(long.id, M.WHOLE_ID)
  assert.deepEqual([long.start, long.end], [0, 30])
})
