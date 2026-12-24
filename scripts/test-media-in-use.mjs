#!/usr/bin/env node
/**
 * Tests for which stored files may be deleted (lib/media-in-use.ts), and for the
 * two that do it: the daily clean-up and cancelling a TikTok. A file something
 * still needs is never deleted, and neither is a customer's to make room.
 *
 *   node scripts/test-media-in-use.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const { ownVideosDone } = loadWith('lib/own-videos.ts')
const { filesStillNeeded } = loadWith('lib/media-in-use.ts')
const { INTERNAL_EMAILS } = loadWith('lib/internal-accounts.ts')

const NOW = Date.now(), ago = days => new Date(NOW - days * 864e5).toISOString()
const url = path => `https://x.supabase.co/storage/v1/object/public/media/${path}`
const proxy = path => `https://socialmate.studio/api/tiktok/video/${path}`
const post = more => ({ id: `p${Math.random()}`, user_id: 'us', status: 'published', published_at: ago(4), media_urls: [url('us/a.mp4')], evergreen: false, is_recurring: false, is_template: false, created_at: ago(9), ...more })
const tiktok = more => ({ id: `t${Math.random()}`, user_id: 'us', status: 'published', scheduled_at: ago(4), created_at: ago(9), video_url: null, video_storage_path: 'us/a.mp4', ...more })
const done = (posts, tiktok = [], library = []) => ownVideosDone(new Set(['us']), { posts, tiktok, library }, NOW)

test('one of our videos goes three days after the post went out, and not before', () => {
  assert.deepEqual(done([post()]), ['us/a.mp4'])
  assert.deepEqual(done([post({ published_at: ago(2.9) })]), [])
  assert.deepEqual(done([post({ published_at: null })]), [], 'no date is not long ago')
  assert.deepEqual(done([post({ media_urls: [proxy('tiktok/us/b%20c.mov?x=1'), 'Photo by Ann on Pexels', null, 'https://example.com/z.mp4'] })]), ['tiktok/us/b c.mov'])
})

test('it stays while anything can still ask for it', () => {
  for (const status of ['draft', 'scheduled', 'publishing', 'partial', 'failed', 'pending_approval', null]) assert.deepEqual(done([post(), post({ status })]), [], String(status))
  for (const kind of ['evergreen', 'is_recurring', 'is_template']) assert.deepEqual(done([post(), post({ [kind]: true })]), [], kind)
  for (const status of ['draft', 'scheduled', 'processing', 'failed']) assert.deepEqual(done([post()], [tiktok({ status })]), [], `TikTok ${status}`)
  assert.deepEqual(done([post()], [tiktok({ scheduled_at: ago(1) })]), [], 'TikTok sent yesterday')
  assert.deepEqual(done([post()], [tiktok({ video_storage_path: null, video_url: proxy('us/a.mp4'), status: 'scheduled' })]), [], 'by its address')
  assert.deepEqual(done([post()], [], [{ id: 'm', url: null, storage_path: 'us/a.mp4' }]), [], 'saved in the library')
  assert.deepEqual(done([post()], [tiktok()]), ['us/a.mp4'], 'both are over')
  assert.deepEqual(done([post(), post({ user_id: 'teammate', status: 'scheduled' })]), [], 'someone else\'s post uses it')
})

test('only ours, only from our own folders, only videos', () => {
  assert.deepEqual(done([post({ user_id: 'customer', media_urls: [url('customer/a.mp4')] })]), [])
  assert.deepEqual(done([post({ media_urls: [url('customer/a.mp4'), url('us/../customer/a.mp4'), url('us/logo.png')] })]), [])
})

test('two thousand made-up accounts: nothing needed is ever picked, and nothing done is missed', () => {
  let seed = 7
  const r = n => (seed = (seed * 48271) % 2147483647) % n, pick = list => list[r(list.length)]
  for (let round = 0; round < 2000; round++) {
    const file = () => pick(['us/1.mp4', 'us/2.mp4', 'us/3.png', 'tiktok/us/4.mov', 'them/5.mp4'])
    const posts = Array.from({ length: 1 + r(6) }, () => post({
      user_id: pick(['us', 'us', 'them']), status: pick(['published', 'published', 'published', 'scheduled', 'partial', 'draft']),
      published_at: pick([ago(1), ago(4), ago(40), null]), media_urls: [url(file()), proxy(file())], evergreen: r(8) === 0, is_recurring: r(9) === 0,
    }))
    const tiktoks = Array.from({ length: r(4) }, () => tiktok({ status: pick(['published', 'scheduled', 'failed', 'in_drafts']), scheduled_at: pick([ago(-2), ago(1), ago(5)]), video_storage_path: file() }))
    const library = r(6) === 0 ? [{ id: 'm', url: url(file()), storage_path: null }] : []
    const has = (p, f) => p.media_urls.some(u => u.endsWith(`/${f}`))
    // Worked out the long way round, file by file.
    const want = ['us/1.mp4', 'us/2.mp4', 'tiktok/us/4.mov'].filter(f =>
      posts.some(p => p.user_id === 'us' && has(p, f)) &&
      posts.filter(p => has(p, f)).every(p => p.status === 'published' && p.published_at !== null && p.published_at < ago(3) && !p.evergreen && !p.is_recurring) &&
      tiktoks.filter(t => t.video_storage_path === f).every(t => ['published', 'in_drafts'].includes(t.status) && t.scheduled_at < ago(3)) &&
      !library.some(m => m.url.endsWith(`/${f}`)))
    assert.deepEqual(done(posts, tiktoks, library).sort(), want.sort(), `round ${round}`)
  }
})

/** The daily job from lib/inngest.ts, run start to end against `db`. */
async function runJob(db) {
  db.auth.admin.listUsers = async ({ page }) => ({ data: { users: page > 1 ? [] : [{ id: 'us', email: INTERNAL_EMAILS[0].toUpperCase() }, { id: 'customer', email: 'c@example.com' }] }, error: null })
  const { cleanupStagedTiktokVideos } = loadWith('lib/inngest.ts', {
    inngest: { Inngest: class { createFunction(_config, _trigger, run) { return { run } } } },
    resend: { Resend: class {} }, '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
  }, { console: { ...console, warn() {} } })
  return cleanupStagedTiktokVideos.run({ step: { run: async (_name, work) => work() } })
}
const world = (fail) => {
  const files = { media: ['us/a.mp4', 'us/waiting.mp4', 'us/logo.png', 'customer/old.mp4', 'tiktok/customer/sent.mp4', 'tiktok/us/twin.mp4', 'tiktok/us/late.mp4'] }
  const db = fakeDb({
    posts: [
      post({ media_urls: [url('us/a.mp4')] }), post({ media_urls: [url('us/gone-already.mp4')] }), post({ media_urls: [url('us/logo.png')] }),
      post({ status: 'scheduled', published_at: null, media_urls: [url('us/waiting.mp4')] }),
      post({ user_id: 'customer', published_at: ago(60), media_urls: [url('customer/old.mp4')] }),
      post({ status: 'scheduled', published_at: null, media_urls: [proxy('tiktok/us/twin.mp4')] }),
    ],
    tiktok_posts: [
      tiktok({ id: 'sent', user_id: 'customer', scheduled_at: ago(2), video_storage_path: 'tiktok/customer/sent.mp4' }),
      tiktok({ id: 'twin', scheduled_at: ago(2), video_storage_path: 'tiktok/us/twin.mp4' }),
      tiktok({ id: 'first', scheduled_at: ago(2), video_storage_path: 'tiktok/us/late.mp4' }), tiktok({ id: 'second', status: 'scheduled', scheduled_at: ago(-2), video_storage_path: 'tiktok/us/late.mp4' }),
    ],
    media_items: [],
  }, { files, fail })
  return { db, files, row: id => db.tables.tiktok_posts.find(t => t.id === id) }
}

test('the daily job, for real: ours that are over and TikTok\'s copies go, everything else stays', async () => {
  const { db, files, row } = world()
  const left = ['us/waiting.mp4', 'us/logo.png', 'customer/old.mp4', 'tiktok/us/twin.mp4', 'tiktok/us/late.mp4']
  assert.deepEqual(await runJob(db), { removed: 1, own: 1 })
  assert.deepEqual(files.media, left)
  assert.equal(row('sent').video_storage_path, null)
  assert.equal(row('twin').video_storage_path, 'tiktok/us/twin.mp4', 'a YouTube post still waits for this one')
  assert.equal(row('first').video_storage_path, 'tiktok/us/late.mp4', 'another TikTok still waits for this one')
  assert.deepEqual(await runJob(db), { removed: 0, own: 0 }, 'the next day has nothing to do')
  assert.deepEqual(files.media, left)
})

test('a read that fails deletes nothing', async () => {
  for (const table of ['posts', 'tiktok_posts', 'media_items']) {
    const { db, files } = world({ [`select ${table}`]: true }), before = [...files.media]
    await assert.rejects(runJob(db), new RegExp(table.split('_')[0]))
    assert.deepEqual(files.media, before, table)
  }
  const { db, files } = world({ 'list media': true })
  await assert.rejects(runJob(db), /could not list files/)
  assert.ok(files.media.includes('us/a.mp4'))
})

test('cancelling a TikTok keeps its video while another post needs it', async () => {
  const cancel = async (posts, fail) => {
    const files = { media: ['tiktok/us/v.mp4'] }
    const db = fakeDb({ tiktok_posts: [tiktok({ id: 't1', status: 'scheduled', scheduled_at: ago(-1), video_storage_path: 'tiktok/us/v.mp4' })], workspaces: [], media_items: [], posts }, { files, fail })
    const route = loadWith('app/api/tiktok/scheduled/[id]/route.ts', {
      'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
      'next/headers': { cookies: async () => ({ getAll: () => [] }) }, '@supabase/ssr': { createServerClient: () => db },
      '@/lib/supabase-admin': { getSupabaseAdmin: () => db }, '@/lib/mfa': { getSignedInUser: async () => ({ data: { user: { id: 'us' } } }) },
    }, { console: { ...console, warn() {} } })
    const res = await route.DELETE({}, { params: Promise.resolve({ id: 't1' }) })
    assert.equal(res.status, 200)
    assert.equal(db.tables.tiktok_posts.length, 0, 'cancelled either way')
    return files.media.length
  }
  assert.equal(await cancel([]), 0, 'nothing else uses it')
  assert.equal(await cancel([post({ media_urls: [url('tiktok/us/v.mp4')] })]), 0, 'only an old post does')
  assert.equal(await cancel([post({ status: 'scheduled', published_at: null, media_urls: [proxy('tiktok/us/v.mp4')] })]), 1)
  assert.equal(await cancel([], { 'select posts': true }), 1, 'when it can\'t tell, it keeps the file')
})

test('a file the library points at by either name is needed', () => {
  assert.deepEqual(Array.from(filesStillNeeded({ posts: [], tiktok: [], library: [{ id: 'm', url: url('us/x.png'), storage_path: 'us/y.png' }] }, NOW)).sort(), ['us/x.png', 'us/y.png'])
})
