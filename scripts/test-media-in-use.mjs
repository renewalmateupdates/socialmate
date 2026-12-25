#!/usr/bin/env node
/**
 * Tests for which stored files something still needs (lib/media-in-use.ts), and for
 * the two places that delete one: the daily clean-up of videos TikTok has taken, and
 * cancelling a TikTok. Our own videos are in scripts/test-own-videos.mjs.
 *
 *   node scripts/test-media-in-use.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const { filesStillNeeded } = loadWith('lib/media-in-use.ts')

const NOW = Date.now(), ago = days => new Date(NOW - days * 864e5).toISOString()
const url = path => `https://x.supabase.co/storage/v1/object/public/media/${path}`
const proxy = path => `https://socialmate.studio/api/tiktok/video/${path}`
const post = more => ({ id: `p${Math.random()}`, user_id: 'us', status: 'published', published_at: ago(4), media_urls: [url('us/a.mp4')], evergreen: false, is_recurring: false, is_template: false, created_at: ago(9), ...more })
const tiktok = more => ({ id: `t${Math.random()}`, user_id: 'us', status: 'published', scheduled_at: ago(4), created_at: ago(9), video_url: null, video_storage_path: 'us/a.mp4', ...more })

/** The daily job from lib/inngest.ts, run start to end against `db`. */
async function runJob(db) {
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

test('the daily job, for real: TikTok\'s copies go, everything else stays', async () => {
  const { db, files, row } = world()
  const left = files.media.filter(f => f !== 'tiktok/customer/sent.mp4')
  assert.deepEqual(await runJob(db), { removed: 1 })
  assert.deepEqual(files.media, left)
  assert.equal(row('sent').video_storage_path, null)
  assert.equal(row('twin').video_storage_path, 'tiktok/us/twin.mp4', 'a YouTube post still waits for this one')
  assert.equal(row('first').video_storage_path, 'tiktok/us/late.mp4', 'another TikTok still waits for this one')
  assert.deepEqual(await runJob(db), { removed: 0 }, 'the next day has nothing to do')
  assert.deepEqual(files.media, left)
})

test('a read that fails deletes nothing', async () => {
  for (const table of ['posts', 'tiktok_posts', 'media_items']) {
    const { db, files } = world({ [`select ${table}`]: true }), before = [...files.media]
    await assert.rejects(runJob(db), new RegExp(table.split('_')[0]))
    assert.deepEqual(files.media, before, table)
  }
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
