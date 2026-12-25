#!/usr/bin/env node
/**
 * A build reads the blog once, and the live site reads each post when it needs it
 * (lib/blog/rows.ts, Dec 25, 2026). Before, each of some 700 pages asked on its own.
 *
 *   node scripts/test-blog-rows.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadWith, repoRoot } from './lib/load-ts.mjs'

/** 698 posts, two of them out at the same moment, behind a client that counts what it is asked. */
function world({ building = false, down = 0 } = {}) {
  const at = i => new Date(Date.UTC(2026, 11, 25) - Math.floor(i / 2) * 3_600_000).toISOString()
  const all = Array.from({ length: 698 }, (_, i) => ({ slug: `post-${String(i).padStart(3, '0')}`, title: `Post ${i}`, excerpt: null, content: `Words of ${i}`, category: 'Guides', author: 'SocialMate', published_at: at(i) }))
  const asked = []
  const from = table => {
    assert.equal(table, 'blog_posts')
    const q = { sort: [], answer: rows => { asked.push(q); return asked.length <= down ? { data: null, error: { message: 'away' } } : { data: rows, error: null } } }
    const sorted = () => [...all].sort((a, b) => { for (const [k, up] of q.sort) if (a[k] !== b[k]) return (a[k] < b[k] ? -1 : 1) * (up ? 1 : -1); return 0 })
      .map(r => Object.fromEntries(q.columns.map(c => [c, r[c]])))
    Object.assign(q, {
      select: c => { q.columns = c.split(', '); return q },
      order: (k, { ascending }) => { q.sort.push([k, ascending]); return q },
      range: async (a, b) => q.answer(sorted().slice(a, b + 1)),
      limit: async n => q.answer(sorted().slice(0, n)),
      eq: (k, v) => { q.where = [k, v]; return q },
      maybeSingle: async () => q.answer(sorted().find(r => r[q.where[0]] === q.where[1]) ?? null),
    })
    return q
  }
  process.env.NEXT_PHASE = building ? 'phase-production-build' : 'phase-production-server'
  const world = { all, asked }
  world.rows = loadWith('lib/blog/rows.ts', {
    '@supabase/supabase-js': { createClient: (_url, _key, options) => { assert.ok(building, 'only a build keeps answers'); world.options = options; return { from } } },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => { assert.ok(!building); return { from } } },
  }, { fetch: async (url, init) => ({ url, init }) })
  return world
}
test.afterEach(() => { delete process.env.NEXT_PHASE })

test('a whole build asks four questions, and every page gets its own post', async () => {
  const { all, asked, rows } = world({ building: true })
  const pages = await Promise.all(all.map(async p => [await rows.blogRow(p.slug), await rows.newestBlogRows(100), await rows.blogRow(p.slug)]))
  assert.equal(asked.length, 4)
  pages.forEach(([post, newest, again], i) => { assert.deepEqual(post, all[i]); assert.equal(again, post); assert.equal(newest.length, 100) })
  assert.deepEqual((await rows.blogRows()).map(r => r.slug), all.map(r => r.slug), 'all of them, newest first')
  assert.equal(asked.length, 4)
  assert.equal(await rows.blogRow('nobody-wrote-this'), null)
})

test('a build asks Next to keep the answers for its other workers', async () => {
  const w = world({ building: true })
  await w.rows.blogRows()
  const { init } = await w.options.global.fetch('https://db.test/rest/v1/blog_posts', { method: 'GET', headers: { apikey: 'k' } })
  assert.deepEqual(init, { method: 'GET', headers: { apikey: 'k' }, next: { revalidate: 86400 } })
  assert.match(w.options.global.headers['x-build'], /^\w+-\d+$/, "and never finds another build's")
})

test('a build and the live site put the related posts in the same order', async () => {
  const slugs = async building => (await world({ building }).rows.newestBlogRows(99)).map(r => r.slug)
  assert.deepEqual(await slugs(true), await slugs(false))
})

test('the live site asks each time, so an edit shows as soon as its page is made again', async () => {
  const { all, asked, rows } = world()
  assert.equal((await rows.blogRow('post-007')).title, 'Post 7')
  all[7].title = 'Edited'
  assert.equal((await rows.blogRow('post-007')).title, 'Edited')
  assert.equal((await rows.blogRows())[7].title, 'Edited')
  all[8].title = 'Edited too'
  assert.equal((await rows.blogRows())[8].title, 'Edited too')
  assert.equal(asked.length, 2 + 4 + 4)
  assert.ok(!asked[0].columns.includes('id'))
})

test('the list for related posts leaves the texts out', async () => {
  const { asked, rows } = world()
  await rows.newestBlogRows(100)
  assert.deepEqual(asked[0].columns, ['slug', 'title', 'category', 'published_at'])
})

test('no answer is an error, never "no such post", and a build asks again', async () => {
  const live = world({ down: 1 })
  await assert.rejects(live.rows.blogRow('post-001'), /away/)
  const build = world({ building: true, down: 1 })
  const first = await Promise.allSettled([build.rows.blogRow('post-001'), build.rows.blogRow('post-002')])
  assert.deepEqual(first.map(r => r.reason?.message), ['away', 'away'])
  assert.equal((await build.rows.blogRow('post-001')).title, 'Post 1')
})

test('both blog pages read through it', () => {
  for (const page of ['app/blog/[slug]/page.tsx', 'app/blog/(index)/page.tsx']) {
    const code = readFileSync(join(repoRoot, page), 'utf8')
    assert.doesNotMatch(code, /getSupabaseAdmin|\.from\('blog_posts'\)/, page)
    assert.match(code, /from '@\/lib\/blog\/rows'/)
  }
})
