#!/usr/bin/env node
/**
 * Tests for lib/blog/redirects.ts and every place that lists blog posts.
 *
 * Nov 29, 2026: 22 posts in 10 sets shared a title (17 in the database, the
 * rest a database row against a post in code). Each extra copy now answers
 * with a permanent redirect to the one kept, and leaves the blog index, the
 * sitemap, the feed, the related posts rail and llms.txt. A list that forgot
 * the filter would keep linking to a page that only redirects, and a sitemap
 * that lists one is the "Page with redirect" Search Console reports.
 *
 *   node scripts/test-blog-redirects.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const read = p => readFileSync(join(root, p), 'utf8')
const { BLOG_REDIRECTS, blogRedirectTarget, isRedirectedPost, blogRedirectRules } = loadTs(join(root, 'lib/blog/redirects.ts'))
const { POSTS } = loadTs(join(root, 'lib/blog/static-posts.ts'))
const entries = Object.entries(BLOG_REDIRECTS)

test('every entry is a slug pointing at a different slug', () => {
  assert.ok(entries.length >= 12)
  for (const [from, to] of entries) {
    assert.match(from, /^[a-z0-9]+(-[a-z0-9]+)*$/, from)
    assert.match(to, /^[a-z0-9]+(-[a-z0-9]+)*$/, to)
    assert.notEqual(from, to)
  }
})

test('a target is a post that is kept, never another redirect', () => {
  for (const [from, to] of entries) assert.equal(blogRedirectTarget(to), null, `${from} -> ${to} -> ${blogRedirectTarget(to)}`)
})

test('a post in code is never redirected: delete it from code instead', () => {
  for (const [from] of entries) assert.ok(!(from in POSTS), `${from} is in lib/blog/static-posts.ts`)
})

test('the targets that are posts in code exist there', () => {
  // The other targets are blog_posts rows, which a test without network can't read.
  for (const slug of ['free-social-media-tools-for-creators', 'how-to-use-ai-for-social-media-captions', 'how-to-schedule-posts-on-bluesky']) {
    assert.ok(slug in POSTS, `${slug} missing from lib/blog/static-posts.ts`)
    assert.ok(Object.values(BLOG_REDIRECTS).includes(slug))
  }
})

test('lookups', () => {
  assert.equal(blogRedirectTarget('caption-writing-formula'), 'how-to-write-social-media-captions-that-get-engagement')
  assert.equal(isRedirectedPost('caption-writing-formula'), true)
  assert.equal(isRedirectedPost('how-to-write-social-media-captions-that-get-engagement'), false)
  assert.equal(isRedirectedPost('why-we-built-socialmate'), false)
  // An object key that every object has is not a redirect.
  for (const s of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) assert.equal(blogRedirectTarget(s), null, s)
})

test('next.config.ts gets one permanent /blog rule per entry', () => {
  const rules = blogRedirectRules()
  assert.equal(rules.length, entries.length)
  for (const [i, [from, to]] of entries.entries()) {
    assert.deepEqual(rules[i], { source: `/blog/${from}`, destination: `/blog/${to}`, permanent: true })
  }
  const config = read('next.config.ts')
  assert.match(config, /import \{ blogRedirectRules \} from "\.\/lib\/blog\/redirects"/)
  assert.match(config, /\.\.\.blogRedirectRules\(\)/)
})

test('lib/blog/redirects.ts imports nothing, so next.config.ts can read it', () => {
  assert.doesNotMatch(read('lib/blog/redirects.ts'), /^\s*import\s/m)
})

test('every list of posts leaves out a post that redirects', () => {
  for (const file of [
    'app/sitemap.ts',
    'app/blog/(index)/page.tsx',
    'app/blog/feed.xml/route.ts',
    'app/blog/[slug]/page.tsx',
    'lib/blog/recent.ts',
  ]) {
    const src = read(file)
    assert.match(src, /from '@\/lib\/blog\/redirects'/, `${file} doesn't import lib/blog/redirects`)
    assert.match(src, /isRedirectedPost\(/, `${file} never checks isRedirectedPost`)
  }
  // The post page doesn't prerender them and its related rail skips them.
  const page = read('app/blog/[slug]/page.tsx')
  assert.match(page, /\.filter\(slug => !isRedirectedPost\(slug\)\)/)
  assert.equal((page.match(/isRedirectedPost\(/g) || []).length >= 3, true)
})

test('the content check skips them and compares titles with the posts in code', () => {
  const src = read('scripts/verify-site-content.mjs')
  assert.match(src, /lib\/blog\/redirects\.ts/)
  assert.match(src, /posts\.filter\(p => !isRedirectedPost\(p\.slug\)\)/)
  assert.match(src, /lib\/blog\/static-posts\.ts: \$\{slug\}/)
})
