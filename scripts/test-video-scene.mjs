#!/usr/bin/env node
/**
 * The finished frame (lib/video/scene.ts): one set of drawing code for Video
 * Studio's preview, the clip maker and every export.
 *
 *   node scripts/test-video-scene.mjs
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
const S = load('lib/video/scene.ts')
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, `${m ?? ''} ${a} is not ${b}`)

/** A context that writes down what it was asked to draw. */
function fakeCtx() {
  const calls = []
  return {
    calls, canvas: {}, font: '',
    save() {}, restore() {}, beginPath() {}, roundRect() {}, fill() {}, fillRect() {}, strokeText() {},
    measureText(s) { return { width: Array.from(s).length * 20 } },
    drawImage(...a) { calls.push(['image', ...a.slice(1)]) },
    fillText(t, x, y) { calls.push(['text', t, x, y]) },
  }
}

test('no layout ever stretches the video', () => {
  // Studio drew every source straight into 720 by 1280, so a wide video came
  // out squashed to a third of its width.
  for (const [sw, sh] of [[1920, 1080], [1080, 1920], [1080, 1080], [640, 480], [2560, 1080]]) {
    for (const layout of ['original', 'fill', 'punch', 'split']) {
      const ctx = fakeCtx()
      S.drawFraming(ctx, { image: {}, w: sw, h: sh }, 1080, 1920, { layout, focusX: 0.3, progress: 0.5, cam: { x: 0.7, y: 0.6, w: 0.25, h: 0.3 } })
      assert.ok(ctx.calls.length > 0)
      for (const [, fx, fy, fw, fh, , , tw, th] of ctx.calls) {
        near(tw / fw, th / fh, `${layout} ${sw}x${sh}`)
        assert.ok(fx >= -0.01 && fy >= -0.01 && fx + fw <= sw + 0.01 && fy + fh <= sh + 0.01, `${layout} reads outside the video`)
      }
    }
  }
})

test('as it is keeps the whole picture; fill covers the whole frame', () => {
  const whole = S.containRect(1920, 1080, 720, 1280)
  near(whole.w, 720); near(whole.h, 405); near(whole.y, 437.5)
  const left = S.coverCrop(1920, 1080, 720, 1280, 0), right = S.coverCrop(1920, 1080, 720, 1280, 1)
  near(left.x, 0); near(left.w, 607.5); near(right.x + right.w, 1920)
  assert.ok(S.coverCrop(1920, 1080, 720, 1280, 0.5, 0.5, 1.16).w < left.w)
})

test('cam and game share the frame with no gap', () => {
  const ctx = fakeCtx()
  S.drawFraming(ctx, { image: {}, w: 1920, h: 1080 }, 1080, 1920, { layout: 'split', cam: { x: 0, y: 0, w: 0.25, h: 0.25 } })
  const [cam, game] = ctx.calls
  assert.equal(cam[6], 0)
  assert.equal(cam[8] + game[8], 1920)
  assert.equal(game[6], cam[8])
})

test('only a tall video counts as tall', () => {
  assert.equal(S.isVertical(1080, 1920), true)
  assert.equal(S.isVertical(720, 1280), true)
  assert.equal(S.isVertical(1080, 1350), false)
  assert.equal(S.isVertical(1920, 1080), false)
  assert.equal(S.isVertical(0, 0), false)
})

test('text breaks between words, never runs off, and loses nothing', () => {
  const measure = s => Array.from(s).length * 10
  assert.deepEqual(S.wrapText(measure, 'one two three four', 90), ['one two', 'three', 'four'])
  assert.deepEqual(S.wrapText(measure, 'line one\nline two', 200), ['line one', 'line two'])
  let seed = 7
  const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n
  for (let i = 0; i < 400; i++) {
    const text = Array.from({ length: 1 + rnd(14) }, () => 'abcdé😀fghij'.repeat(3).slice(0, 1 + rnd(24))).join(rnd(5) ? ' ' : '\n')
    const max = 30 + rnd(200)
    const lines = S.wrapText(measure, text, max)
    for (const l of lines) assert.ok(measure(l) <= max || Array.from(l).length === 1, `"${l}" is wider than ${max}`)
    assert.equal(lines.join('').replace(/\s/g, ''), text.replace(/\s/g, ''))
  }
})

test('text stays in the band TikTok leaves clear', () => {
  for (const position of ['top', 'center', 'bottom']) {
    const ctx = fakeCtx()
    S.drawTextBlock(ctx, { text: 'Two short lines of words here', position, color: '#fff', size: 32, box: true }, 720, 1280, 'x')
    const ys = ctx.calls.map(c => c[3])
    assert.ok(Math.min(...ys) > 1280 * 0.12 && Math.max(...ys) < 1280 * 0.72, position)
  }
  const none = fakeCtx()
  S.drawTextBlock(none, { text: '   ', position: 'top', color: '#fff', size: 32, box: true }, 720, 1280, 'x')
  assert.equal(none.calls.length, 0)
})

test('a picture can always be caught again, and shows only when asked to', () => {
  const o = { x: 0.5, y: 0.5, size: 0.4, ratio: 2, start: 1, end: 3, opacity: 1 }
  const far = S.placeOverlay(o, { x: 9, y: -4, size: 40 })
  assert.deepEqual([far.x, far.y, far.size], [1, 0, S.IMAGE_MAX])
  assert.equal(S.placeOverlay(o, { size: 0 }).size, S.IMAGE_MIN)
  const r = S.overlayRect(o, 1000, 2000)
  assert.deepEqual([r.x, r.y, r.w, r.h], [300, 900, 400, 200])
  assert.deepEqual([0.9, 1, 2.99, 3].map(t => S.showsAt(o, t)), [false, true, true, false])
  assert.equal(S.showsAt({ start: 0, end: null }, 9999), true)
})

test('a file that has to fit under 50 MB does', () => {
  const src = readFileSync(join(root, 'lib/video/render.ts'), 'utf8')
  const code = ts.transpileModule(src.slice(src.indexOf('export function bitrateFor'), src.indexOf('/** 1080 wide when')), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const mod = { exports: {} }
  new Function('module', 'exports', code)(mod, mod.exports)
  const { bitrateFor } = mod.exports
  for (let s = 1; s <= 180; s++) for (const [w, h] of [[1080, 1920], [1920, 1080], [720, 1280]]) {
    const mb = (bitrateFor(s, w, h, true) + 160_000) * s / 8 / 1024 / 1024
    assert.ok(mb < 48, `${s} s at ${w}x${h} is ${mb.toFixed(1)} MB`)
  }
  assert.equal(bitrateFor(20, 1280, 720), 6_000_000, 'a wide 720p video is not a sharp one')
  assert.equal(bitrateFor(20, 1080, 1920), 10_000_000)
})

test('Studio draws through the shared code, once', () => {
  const src = readFileSync(join(root, 'app/tiktok/studio/TikTokStudioClient.tsx'), 'utf8')
  assert.doesNotMatch(src, /drawImage\(v, 0, 0, CANVAS_W, CANVAS_H\)/, 'the squash is back')
  assert.doesNotMatch(src, /style=\{\{ filter: composedFilter/, 'the filter was applied twice on screen')
  assert.match(src, /draw: \(ctx, src, t\) => paint\(/)
  assert.match(src, /paint\(ctx, \{ image: v/)
})
