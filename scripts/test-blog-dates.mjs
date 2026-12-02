#!/usr/bin/env node
/**
 * Tests for lib/blog/dates.ts and the blog post page that uses it.
 *
 * Every blog post's Article schema had no datePublished. A read of the structured
 * data on all 904 sitemap pages (Dec 2, 2026) found it missing from all 702
 * Article blocks, and Open Graph said nothing about the date either, so search and
 * answer engines had to guess how old a post was. The date was on the page, as
 * text, the whole time.
 *
 *   node scripts/test-blog-dates.mjs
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

// Loads lib/*.ts the way the app would; both of these import nothing.
function load(rel) {
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(mod, mod.exports, require)
  return mod.exports
}

const { isoDateFromDisplay, postPublishedISO } = load('lib/blog/dates.ts')
const { POSTS } = load('lib/blog/static-posts.ts')

test('a date as a reader sees it becomes an ISO date', () => {
  assert.equal(isoDateFromDisplay('Mar 1, 2026'), '2026-03-01')
  assert.equal(isoDateFromDisplay('March 1, 2026'), '2026-03-01')
  assert.equal(isoDateFromDisplay('Sept 9, 2026'), '2026-09-09')
  assert.equal(isoDateFromDisplay('  Nov 27, 2026  '), '2026-11-27')
  assert.equal(isoDateFromDisplay('Dec 31, 2026'), '2026-12-31')
  assert.equal(isoDateFromDisplay('Jan 28, 2026'), '2026-01-28')
})

test('what is not a real date is refused, never guessed', () => {
  for (const s of ['', null, undefined, 'Soon', 'Feb 30, 2026', 'Apr 31, 2026', 'Foo 3, 2026', 'Mar 1 2026',
    '2026-03-01', 'Mar 32, 2026', 'Mar 0, 2026', 'Ma 1, 2026', 'Marching 3, 2026']) {
    assert.equal(isoDateFromDisplay(s), undefined, String(s))
  }
})

test('a database row keeps its own timestamp, in ISO form', () => {
  assert.equal(postPublishedISO({ published: '2026-03-03T05:34:27.657009+00:00', date: 'March 3, 2026' }), '2026-03-03T05:34:27.657Z')
  assert.equal(postPublishedISO({ published: '2026-11-27T18:29:46.922+00:00' }), '2026-11-27T18:29:46.922Z')
  // An offset is honored, not dropped: 23:30 at -05:00 is already the next day in UTC.
  assert.equal(postPublishedISO({ published: '2026-04-11T23:30:00-05:00' }), '2026-04-12T04:30:00.000Z')
})

test('a post with no usable timestamp falls back to the date the reader sees', () => {
  assert.equal(postPublishedISO({ published: 'not a date', date: 'March 3, 2026' }), '2026-03-03')
  assert.equal(postPublishedISO({ published: null, date: 'Mar 1, 2026' }), '2026-03-01')
  assert.equal(postPublishedISO({ date: 'Mar 1, 2026' }), '2026-03-01')
  assert.equal(postPublishedISO({ published: '', date: '' }), undefined)
  assert.equal(postPublishedISO({}), undefined)
})

test('every post kept in code has a date that reads', () => {
  const slugs = Object.keys(POSTS)
  assert.ok(slugs.length >= 60, `expected the static posts, found ${slugs.length}`)
  // A new post with a date written another way would otherwise lose its datePublished in silence.
  const unreadable = slugs.filter(slug => !isoDateFromDisplay(POSTS[slug].date))
  assert.deepEqual(unreadable, [])
})

test('the post page puts the date in the Article schema and in Open Graph', () => {
  const page = read('app/blog/[slug]/page.tsx')
  assert.match(page, /import \{ postPublishedISO \} from '@\/lib\/blog\/dates'/)
  // The database reader keeps the ISO timestamp next to the display date.
  assert.match(page, /published:\s+db\.published_at/)
  assert.match(page, /\.\.\.\(published \? \{ datePublished: published \} : \{\}\)/)
  assert.match(page, /\.\.\.\(published \? \{ publishedTime: published \} : \{\}\)/)
  assert.match(page, /type:\s+'article'/)
  // blog_posts.updated_at is not kept by a trigger, so it cannot stand in for a modified date.
  assert.ok(!/dateModified|modifiedTime/.test(page), 'no modified date until something records real edits')
})
