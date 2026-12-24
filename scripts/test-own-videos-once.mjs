#!/usr/bin/env node
/**
 * Tests for storing each of our own videos once (scripts/store-own-videos-once.mjs).
 * Whatever moves, every post still has the same video, and it is still there.
 *
 *   node scripts/test-own-videos-once.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'
import { planOnce, storeOnce } from './store-own-videos-once.mjs'

const NOW = Date.parse('2026-12-28T12:00:00Z'), inHours = h => new Date(NOW + h * 36e5).toISOString()
const address = path => `https://x.supabase.co/storage/v1/object/public/media/${path}`
const file = (path, tag = 'A', more) => ({ path, owner: 'us', size: 100, tag, ...more })
const post = (id, media, more) => ({ id, user_id: 'us', status: 'scheduled', scheduled_at: inHours(20), media_urls: media.map(m => (m.includes('/') ? address(m) : m)), ...more })
const tiktok = (path, status = 'scheduled') => ({ id: path, status, video_storage_path: path, video_url: `https://socialmate.studio/api/tiktok/video/${path}` })
const plan = (files, posts, tiktoks = [], library = []) => {
  const { media, remove } = planOnce({ files, use: { posts, tiktok: tiktoks, library }, address }, NOW)
  return { media: Object.fromEntries(media), remove }
}
const pair = [file('us/a.mp4'), file('tiktok/us/a.mp4')]

test('a post moves to the copy TikTok uses, in its place among its other files', () => {
  assert.deepEqual(plan(pair, [post('p', ['us/one.png', 'us/a.mp4', 'Photo by Ann on Pexels'])], [tiktok('tiktok/us/a.mp4')]), {
    media: { p: [address('us/one.png'), address('tiktok/us/a.mp4'), 'Photo by Ann on Pexels'] }, remove: ['us/a.mp4'],
  })
  // No TikTok: the copy a post already uses stays, and one nothing uses goes.
  assert.deepEqual(plan([file('us/spare.mp4'), file('us/a.mp4')], [post('p', ['us/a.mp4'])]), { media: {}, remove: ['us/spare.mp4'] })
  assert.deepEqual(plan([file('us/a.mp4'), file('us/b.mp4')], [post('p', ['us/a.mp4']), post('q', ['us/b.mp4'])]), { media: { q: [address('us/a.mp4')] }, remove: ['us/b.mp4'] })
})

test('what it leaves alone', () => {
  const none = { media: {}, remove: [] }, used = [tiktok('tiktok/us/a.mp4')]
  assert.deepEqual(plan([file('us/a.mp4', 'A'), file('tiktok/us/a.mp4', 'B')], [post('p', ['us/a.mp4'])], used), none, 'another video')
  assert.deepEqual(plan([file('us/a.mp4'), file('tiktok/us/a.mp4', 'A', { size: 101 })], [post('p', ['us/a.mp4'])], used), none, 'another size')
  assert.deepEqual(plan([file('us/a.mp4'), file('tiktok/other/a.mp4', 'A', { owner: 'other' })], [post('p', ['us/a.mp4'])]), none, 'another account\'s copy')
  assert.deepEqual(plan([file('tiktok/us/a.mp4'), file('tiktok/us/b.mp4')], [], [tiktok('tiktok/us/a.mp4'), tiktok('tiktok/us/b.mp4')]), none, 'both are TikTok\'s')
  assert.deepEqual(plan(pair, [post('p', ['us/a.mp4'])], used, [{ id: 'm', url: address('us/a.mp4'), storage_path: 'us/a.mp4' }]), none, 'it is in the library')
  for (const [why, more] of Object.entries({ 'due in ten minutes': { scheduled_at: inHours(1 / 6) }, 'late': { scheduled_at: inHours(-1) }, 'no time': { scheduled_at: null }, 'going out now': { status: 'publishing' }, 'a teammate\'s': { user_id: 'mate' } })) {
    assert.deepEqual(plan(pair, [post('p', ['us/a.mp4'], more), post('q', ['us/a.mp4'])], used), none, why)
  }
})

test('five thousand made-up accounts: every post keeps the same video, and it is still stored', () => {
  let seed = 11
  const r = n => (seed = (seed * 48271) % 2147483647) % n, pick = list => list[r(list.length)]
  let moved = 0
  for (let round = 0; round < 5000; round++) {
    const files = Array.from({ length: 2 + r(8) }, (_, i) => file(`${pick(['us', 'tiktok/us'])}/${i}.mp4`, pick(['A', 'B', 'C'])))
    const posts = Array.from({ length: r(7) }, (_, i) => post(`p${i}`, Array.from({ length: 1 + r(3) }, () => pick(files).path), { status: pick(['scheduled', 'scheduled', 'published', 'draft', 'failed', 'publishing']), scheduled_at: pick([inHours(20), inHours(0.1)]), user_id: pick(['us', 'us', 'us', 'mate']) }))
    const tiktoks = files.filter(f => f.path.startsWith('tiktok/') && r(2)).map(f => tiktok(f.path)), library = r(5) ? [] : [{ id: 'm', url: null, storage_path: pick(files).path }]
    const { media, remove } = plan(files, posts, tiktoks, library)
    const tag = new Map(files.map(f => [address(f.path), f.tag])), left = new Set(files.map(f => f.path).filter(p => !remove.includes(p)).map(address))
    for (const p of posts) {
      const now = media[p.id] ?? p.media_urls
      assert.deepEqual(now.map(u => tag.get(u)), p.media_urls.map(u => tag.get(u)), `round ${round}: the same videos in the same order`)
      assert.ok(now.every(u => left.has(u)), `round ${round}: still stored`)
      if (media[p.id]) { moved++; assert.ok(p.user_id === 'us' && p.status !== 'publishing') }
    }
    for (const t of tiktoks) assert.ok(left.has(address(t.video_storage_path)), `round ${round}: TikTok's file`)
    for (const m of library) assert.ok(left.has(address(m.storage_path)), `round ${round}: the library's file`)
    assert.deepEqual(planOnce({ files: files.filter(f => left.has(address(f.path))), use: { posts: posts.map(p => ({ ...p, media_urls: media[p.id] ?? p.media_urls })), tiktok: tiktoks, library }, address }, NOW).media.size, 0, `round ${round}: a second run moves nothing`)
  }
  assert.ok(moved > 2000, `${moved} posts moved`)
})

test('run for real: looks first, changes only when told, and a failure deletes nothing', async () => {
  const later = new Date(Date.now() + 9 * 36e5).toISOString()
  const world = ({ fail, breakLook } = {}) => {
    const files = { media: ['us/a.mp4', 'tiktok/us/a.mp4', 'us/other.mp4', 'customer/a.mp4'] }
    const row = { published_at: null, evergreen: false, is_recurring: false, is_template: false, created_at: '2026-12-20' }
    const db = fakeDb({
      posts: [{ ...post('p', ['us/a.mp4']), ...row, scheduled_at: later }, { ...post('c', ['customer/a.mp4'], { user_id: 'customer' }), ...row, scheduled_at: later }],
      tiktok_posts: [{ ...tiktok('tiktok/us/a.mp4'), scheduled_at: later, created_at: '2026-12-20' }], media_items: [],
    }, { files, fail })
    db.auth.admin.listUsers = async ({ page }) => ({ data: { users: page > 1 ? [] : [{ id: 'us', email: loadTs('lib/internal-accounts.ts').INTERNAL_EMAILS[0] }, { id: 'customer', email: 'c@example.com' }] }, error: null })
    const plain = db.storage.from
    let looks = 0
    db.storage.from = name => ({ ...plain(name), list: async (folder, o) => {
      if (breakLook && ++looks > 2) return { data: null, error: { message: 'storage is down' } }
      const { data, error } = await plain(name).list(folder, o)
      return { data: data?.map(f => ({ ...f, metadata: { size: 100, eTag: f.name === 'other.mp4' ? 'B' : 'A' } })), error }
    } })
    const said = []
    return { db, files, said, post: id => db.tables.posts.find(p => p.id === id), run: yes => storeOnce(db, { base: 'https://x.supabase.co', yes, say: line => said.push(line) }) }
  }
  const w = world(), all = [...w.files.media]
  await w.run(false)
  assert.match(w.said.join(' '), /3 videos of ours are stored\. 1 are second copies.*1 posts would.*Nothing was changed/)
  assert.deepEqual(w.files.media, all)
  assert.deepEqual(w.post('p').media_urls, [address('us/a.mp4')])
  await w.run(true)
  assert.deepEqual(w.post('p').media_urls, [address('tiktok/us/a.mp4')])
  assert.deepEqual(w.post('c').media_urls, [address('customer/a.mp4')])
  assert.deepEqual(w.files.media, ['tiktok/us/a.mp4', 'us/other.mp4', 'customer/a.mp4'])
  w.said.length = 0
  await w.run(true)
  assert.match(w.said.join(' '), /0 are second copies.*Done: 0 posts changed, 0 second copies deleted/)

  for (const [trouble, why] of [[{ fail: { 'update posts': true } }, /update posts failed/], [{ breakLook: true }, /storage is down/], [{ fail: { 'select tiktok_posts': true } }, /tiktok_posts/]]) {
    const b = world(trouble)
    await assert.rejects(b.run(true), why)
    assert.deepEqual(b.files.media, all, String(why))
  }
})
