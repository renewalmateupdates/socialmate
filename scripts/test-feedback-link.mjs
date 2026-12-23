#!/usr/bin/env node
/**
 * Nothing floats over Video Studio's own buttons (Dec 22, 2026).
 *
 * The round feedback button covered the trim strip and Post on a phone and
 * Schedule on a laptop, and the "TikTok connected" note covered "Next: caption
 * and post". Feedback is a link in the page there, and the button hides only
 * while that link is up.
 *
 *   node scripts/test-feedback-link.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(join(root, 'package.json'))('typescript')
const read = rel => readFileSync(join(root, rel), 'utf8')

/** A fresh copy each time: the module keeps its state for the life of the page. */
function load() {
  const mod = { exports: {} }
  const js = ts.transpileModule(read('lib/feedback-link.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  new Function('module', 'exports', js)(mod, mod.exports)
  return mod.exports
}

test('the button knows when a link is on the page, and when it has gone', () => {
  const f = load()
  let told = 0
  const stop = f.subscribeFeedbackLinks(() => { told++ })
  assert.equal(f.hasFeedbackLink(), false)
  const first = f.addFeedbackLink(), second = f.addFeedbackLink()
  assert.equal(f.hasFeedbackLink(), true)
  first(); first()
  assert.equal(f.hasFeedbackLink(), true, 'one link left, and a cleanup that runs twice counts once')
  second()
  assert.equal(f.hasFeedbackLink(), false)
  assert.equal(told, 4)
  stop(); f.addFeedbackLink()
  assert.equal(told, 4)
})

test('pressing the link opens the box, even before the box has loaded', () => {
  const f = load()
  let opened = 0
  f.openFeedback()
  const stop = f.onOpenFeedback(() => { opened++ })
  assert.equal(opened, 1, 'the early press is kept')
  f.openFeedback()
  assert.equal(opened, 2)
  stop(); f.openFeedback(); f.onOpenFeedback(() => { opened++ })
  assert.equal(opened, 3)
})

test('the floating button hides only for a link on the page, never for an address', () => {
  const src = read('components/FeedbackWidget.tsx')
  assert.match(src, /inPage \? 'hidden' :/)
  assert.doesNotMatch(src, /'\/tiktok\/studio'/)
  assert.match(read('components/FeedbackLink.tsx'), /useEffect\(\(\) => addFeedbackLink\(\), \[\]\)/)
  assert.match(read('components/FeedbackLink.tsx'), /min-h-\[44px\]/)
})

test('Video Studio has the link once a video is in, and its note stays off the buttons', () => {
  const src = read('app/tiktok/studio/TikTokStudioClient.tsx')
  assert.match(src, /\{videoUrl && <FeedbackLink \/>\}/)
  assert.match(src, /<Toast message=\{videoUrl \? '' : connectedToast\} type="success" place="top" \/>/)
  assert.doesNotMatch(src, /TikTok connected\. Drop/, 'a phone has nothing to drop')
})

test('a toast keeps a margin on both sides of a phone', () => {
  assert.match(read('components/Toast.tsx'), /right-6 max-w-\[calc\(100vw-3rem\)\]/)
})
