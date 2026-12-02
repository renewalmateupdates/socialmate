#!/usr/bin/env node
/**
 * Every page that sets its own `openGraph` must name a share image.
 *
 * Next.js replaces a page's whole `openGraph` object instead of merging it into
 * its parent's. The root layout names the image, so a page that set only a title,
 * a description and a URL lost it: 167 pages (every /vs comparison, 31 /for pages,
 * 14 guides, the free tools) had no og:image, and shared on LinkedIn, Facebook,
 * Discord, Slack or iMessage they were bare links. A read of the page tags on all
 * 904 sitemap pages (Dec 2, 2026) found it; nothing errored, every page answered 200.
 *
 *   node scripts/test-og-images.mjs
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')
const walk = dir => readdirSync(dir).flatMap(f => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : [p]
})

// How many `openGraph: { ... }` object literals in this source have no `images` property.
// It parses the source, so an `openGraph` inside a string or a comment is not counted.
function openGraphWithoutImages(source, fileName = 'file.tsx') {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  let missing = 0
  const visit = node => {
    if (ts.isPropertyAssignment(node) && node.name.getText(sf) === 'openGraph' && ts.isObjectLiteralExpression(node.initializer)) {
      const names = node.initializer.properties.map(p => (p.name ? p.name.getText(sf) : null))
      if (!names.includes('images')) missing++
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return missing
}

test('the scanner sees an openGraph with no image and leaves the rest alone', () => {
  assert.equal(openGraphWithoutImages(`export const metadata = { openGraph: { title: 'x', url: 'y' } }`), 1)
  assert.equal(openGraphWithoutImages(`export const metadata = {\n  openGraph: {\n    title: 'x',\n    images: OG_IMAGES,\n  },\n}`), 0)
  assert.equal(openGraphWithoutImages(`const m = { openGraph: { title: 'x', images: [{ url: '/a.png' }] } }`), 0)
  assert.equal(openGraphWithoutImages(`const m = { openGraph: { ...base, title: 'x' } }`), 1, 'a spread is not an image')
  assert.equal(openGraphWithoutImages(`const m = { twitter: { title: 'x' }, alternates: { canonical: 'y' } }`), 0)
  assert.equal(openGraphWithoutImages(`const s = "openGraph: { title: 'x' }" // openGraph: { title: 'y' }`), 0, 'a string or comment is not a property')
  assert.equal(openGraphWithoutImages(`const a = { openGraph: { title: 'x' } }, b = { openGraph: { title: 'y', images: [] } }`), 1)
  assert.equal(openGraphWithoutImages(`export async function generateMetadata() { return { openGraph: { title: a.title, url } } }`), 1)
})

test('every openGraph under app/ names a share image', () => {
  const offenders = []
  for (const file of walk(join(root, 'app')).filter(f => /\.(ts|tsx)$/.test(f))) {
    const source = readFileSync(file, 'utf8')
    if (!source.includes('openGraph')) continue
    const n = openGraphWithoutImages(source, file)
    if (n) offenders.push(`${relative(root, file).replace(/\\/g, '/')}${n > 1 ? ` (${n} objects)` : ''}`)
  }
  assert.deepEqual(offenders, [], "Next replaces a page's whole openGraph: add `images: OG_IMAGES` (from '@/lib/og-image') to each")
})

test('the share image exists, and the layout uses the shared declaration', () => {
  assert.ok(existsSync(join(root, 'public', 'og-image.png')), 'public/og-image.png')
  assert.match(read('lib/og-image.ts'), /url: '\/og-image\.png'/)
  const layout = read('app/layout.tsx')
  assert.match(layout, /import \{ OG_IMAGES \} from '@\/lib\/og-image'/)
  assert.match(layout, /images: OG_IMAGES,/)
  assert.ok(!layout.includes("url: '/og-image.png'"), 'the layout does not keep its own copy of the declaration')
})
