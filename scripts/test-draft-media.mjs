#!/usr/bin/env node
/**
 * A reopened draft keeps its media (Dec 5-8, 2026). Compose sent only new
 * uploads, so scheduling a saved draft dropped its picture, and a plain draft
 * save kept no media at all.
 *
 *   node --test scripts/test-draft-media.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = f => readFileSync(join(root, f), 'utf8')

const out = ts.transpileModule(read('lib/publish/post-inputs.ts'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
const mod = await import('data:text/javascript;base64,' + Buffer.from(out.replace(/^import .*$/gm, '')).toString('base64'))

test('removing a photo also removes its credit line', () => {
  const list = ['https://x/a.jpg', 'Photo by Ann on Unsplash', 'https://x/b.mp4']
  assert.deepEqual(mod.withoutMediaFile(list, 'https://x/a.jpg'), ['https://x/b.mp4'])
  assert.deepEqual(mod.withoutMediaFile(list, 'https://x/b.mp4'), ['https://x/a.jpg', 'Photo by Ann on Unsplash'])
  assert.deepEqual(mod.withoutMediaFile(list, 'https://x/none.jpg'), list)
})

test('Compose sends what a reopened post already had, not only new uploads', () => {
  const src = read('app/compose/page.tsx')
  assert.match(src, /const attachedMediaUrls = Array\.from\(new Set\(\[\s*\.\.\.\(draftMediaUrls \?\? \[\]\)/)
  assert.doesNotMatch(src, /uploadedMediaUrls/)
  assert.match(src, /const saveDraft = async[\s\S]{0,900}mediaUrls: attachedMediaUrls/)
})

test('the draft route saves media on a plain draft and leaves it alone when none is sent', () => {
  const src = read('app/api/posts/draft/route.ts')
  assert.match(src, /if \(media\) updateData\.media_urls = media/)
  assert.match(src, /if \(media\?\.length\) insertPayload\.media_urls = media/)
})

test('a scheduled post saves its media in the insert, not a later update', () => {
  const src = read('app/api/posts/create/route.ts')
  assert.match(src, /\.\.\.\(mediaUrls\?\.length > 0 && \{ media_urls: mediaUrls \}\)/)
  assert.doesNotMatch(src, /\.update\(\{ media_urls: mediaUrls \}\)/)
})
