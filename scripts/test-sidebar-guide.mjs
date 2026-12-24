#!/usr/bin/env node
/**
 * The sidebar's quick guide never opens over a first post (Dec 22, 2026).
 *
 * It opened once per browser on the first screen with a sidebar. For a new
 * person that is Video Studio, straight from TikTok's consent screen, and the
 * guide covered the place to add their video.
 *
 *   node scripts/test-sidebar-guide.mjs
 */
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(join(root, 'package.json'))('typescript')
const read = rel => readFileSync(join(root, rel), 'utf8')

const mod = { exports: {} }
new Function('module', 'exports', ts.transpileModule(read('lib/sidebar-guide.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)(mod, mod.exports)
const { guideWaitsOn } = mod.exports

test('waits where someone connects an account or makes something', () => {
  for (const path of ['/tiktok/studio', '/compose', '/accounts', '/accounts/destinations', '/bulk-scheduler', '/link-in-bio', '/clips', '/create']) {
    assert.equal(guideWaitsOn(path), true, path)
    assert.ok(existsSync(join(root, 'app', path, 'page.tsx')), `${path} is a real page`)
  }
})

test('opens on the other screens, and on names that only start the same', () => {
  for (const path of ['/dashboard', '/queue', '/calendar', '/settings', '/accountsx', '/composer']) {
    assert.equal(guideWaitsOn(path), false, path)
  }
})

test('an unknown path waits', () => {
  assert.equal(guideWaitsOn(null), true)
  assert.equal(guideWaitsOn(''), true)
})

test('the guide asks before it opens by itself', () => {
  const src = read('components/SidebarGuide.tsx')
  assert.match(src, /if \(!guideWaitsOn\(pathname\) && !localStorage\.getItem\(GUIDE_SEEN_KEY\)\) setOpen\(true\)/)
  assert.equal((src.match(/setOpen\(true\)/g) ?? []).length, 2, 'one by itself, one when someone asks for it')
})

test('the menu keeps its height above the stats and theme boxes', () => {
  assert.match(read('components/Sidebar.tsx'), /<nav className=\{`flex-1 \$\{isIconOnly \? 'p-1' : 'p-3 min-h-\[20rem\]'\}/)
})

test('a video in the Studio is not centered in the height of the post form', () => {
  assert.match(read('app/tiktok/studio/TikTokStudioClient.tsx'), /bg-black\/50 p-4 md:p-6\$\{videoUrl \? ' md:flex-none' : ''\}/)
})

test('setup sends a new TikTok connection to a screen the guide waits on', () => {
  const target = read('app/onboarding/OnboardingClient.tsx').match(/router\.replace\('(\/tiktok\/studio)\?from=onboarding/)
  assert.ok(target, 'setup still opens Video Studio')
  assert.equal(guideWaitsOn(target[1]), true)
})
