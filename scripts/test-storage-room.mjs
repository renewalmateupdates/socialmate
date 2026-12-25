#!/usr/bin/env node
/**
 * The storage each plan promises, held on the server, and the Media Library that
 * shows all of it (lib/storage-room.ts, app/api/media).
 *
 *   node scripts/test-storage-room.mjs
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const GB = 1024 ** 3, MB = 1024 ** 2
const ANN = { id: 'ann-id', email: 'ann@example.com' }, BEN = { id: 'ben-id', email: 'ben@example.com' }
const pub = path => `https://x.supabase.co/storage/v1/object/public/media/${path}`
const quiet = { console: { ...console, warn() {}, error() {} } }
const room = loadWith('lib/storage-room.ts', {}, quiet)

/** Ann's four folders holding `mb` megabytes in all, half of it from Video Studio. Ben has one file. */
const world = ({ mb = 10, plan = null, benPlan = null, more = {}, fail } = {}) => {
  const files = { media: ['ann-id/a.png', 'tiktok/ann-id/v.webm', 'create-exports/ann-id/x.webm', 'white-label/ann-id/logo.png', 'ben-id/b.png'] }
  const sizes = { 'ann-id/a.png': mb * MB / 4, 'tiktok/ann-id/v.webm': mb * MB / 2, 'create-exports/ann-id/x.webm': mb * MB / 8, 'white-label/ann-id/logo.png': mb * MB / 8, 'ben-id/b.png': 5 * GB }
  return fakeDb({
    workspaces: [{ id: 'w1', owner_id: ANN.id, is_personal: true, plan }, { id: 'w2', owner_id: BEN.id, is_personal: true, plan: benPlan }],
    user_settings: [], team_members: [], posts: [], tiktok_posts: [], bio_pages: [], campaigns: [],
    media_items: [{ id: 'm1', user_id: ANN.id, storage_path: 'ann-id/a.png', filename: 'dog.png', url: pub('ann-id/a.png') }],
    ...more,
  }, { files, sizes, fail })
}

/** A route as the site runs it, for `user`. */
function route(file, db, user = ANN) {
  const mod = loadWith(file, {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) }, '@supabase/ssr': { createServerClient: () => db },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db }, '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/feature-flag-check': { isFeatureEnabled: async () => true, featurePausedMessage: () => '' },
  }, quiet)
  return {
    get: (path = '/') => mod.GET({ url: `http://site${path}` }),
    post: body => mod.POST({ json: async () => body, formData: async () => new Map([['file', body]]) }),
    del: body => mod.DELETE({ json: async () => body }),
  }
}

test('everything a person stored counts, from every page, and nobody else’s', async () => {
  const files = await room.storedFiles(world({ mb: 8 }), ANN.id)
  assert.equal(files.length, 4)
  assert.equal(files.reduce((n, f) => n + f.bytes, 0), 8 * MB)
  assert.ok(files.every(f => f.path.includes('ann-id') && f.type && f.at))
  const many = fakeDb({}, { files: { media: Array.from({ length: 2300 }, (_, i) => `ann-id/${i}.png`) } })
  assert.equal((await room.storedFiles(many, ANN.id)).length, 2300, 'storage answers 1,000 at a time')
  await assert.rejects(room.storedFiles(world({ fail: { 'list media': true } }), ANN.id), /storage list/)
})

test('the room is the plan’s, or the best team’s', async () => {
  assert.equal(await room.storageLimit(world(), ANN), GB)
  assert.equal(await room.storageLimit(world({ plan: 'pro' }), ANN), 10 * GB)
  const team = { team_members: [{ email: ANN.email, owner_id: BEN.id, status: 'active', role: 'editor' }] }
  assert.equal(await room.storageLimit(world({ benPlan: 'agency', more: team }), ANN), 50 * GB, 'an editor on an Agency team')
  assert.equal(await room.storageLimit(world({ plan: 'pro', more: team }), ANN), 10 * GB, 'a Free team takes nothing away')
})

test('a file fits up to the last byte, and the refusal says what to do', async () => {
  const db = world({ mb: 1000 })
  assert.equal(await room.whyNoRoom(db, ANN, 24 * MB), null)
  const why = await room.whyNoRoom(db, ANN, 24 * MB + 1)
  assert.match(why, /1 GB/); assert.match(why, /Media Library/); assert.match(why, /bigger plan/)
  assert.doesNotMatch(await room.whyNoRoom(world({ mb: 50 * 1024, plan: 'agency' }), ANN, 1), /bigger plan/, 'there is no bigger one')
  assert.equal(await room.whyNoRoom(world({ mb: 5000, fail: { 'list media': true } }), ANN, 1), null, 'a count that fails lets the post through')
})

test('every way to add a file asks for room before anything is stored', async () => {
  const doors = {
    'app/api/media/upload-url/route.ts': r => r.post({ name: 'v.mp4', type: 'video/mp4', size: 40 * MB }),
    'app/api/media/upload/route.ts': r => r.post({ name: 'v.mp4', type: 'video/mp4', size: 40 * MB, arrayBuffer: async () => new ArrayBuffer(8) }),
    'app/api/tiktok/upload-url/route.ts': r => r.get(`/api/tiktok/upload-url?size=${40 * MB}`),
  }
  for (const [file, open] of Object.entries(doors)) {
    const full = world({ mb: 1000 }), no = await open(route(file, full))
    assert.equal(no.status, 413, file); assert.match(no.body.error, /doesn't fit/, file)
    assert.ok(!full.log.some(l => ['sign', 'upload'].includes(l.op)), `${file} stored something anyway`)
    const free = world({ mb: 10 }), yes = await open(route(file, free))
    assert.equal(yes.status, 200, file)
    assert.equal(free.log.filter(l => ['sign', 'upload'].includes(l.op)).length, 1, file)
  }
  // A page that writes to storage by itself is a door with nobody at it.
  for (const dir of ['app', 'components', 'lib', 'hooks', 'contexts']) {
    for (const f of readdirSync(join(repoRoot, dir), { recursive: true }).map(String).filter(f => /\.tsx?$/.test(f))) {
      const src = readFileSync(join(repoRoot, dir, f), 'utf8')
      if (!/storage\s*\.from\(\s*'media'\s*\)\s*\.(upload|createSignedUploadUrl)\(/.test(src)) continue
      assert.ok(f.endsWith('route.ts'), `${dir}/${f} puts files in storage from the browser`)
      assert.ok(src.includes('whyNoRoom(') || f.replaceAll('\\', '/').includes('white-label/logo-upload'), `${dir}/${f} never asks for room`)
    }
  }
})

test('the library lists it all, with a name where there is one', async () => {
  const { status, body } = await route('app/api/media/route.ts', world({ mb: 8, plan: 'pro' })).get()
  assert.equal(status, 200)
  assert.deepEqual([body.files.length, body.used, body.limit], [4, 8 * MB, 10 * GB])
  const dog = body.files.find(f => f.path === 'ann-id/a.png')
  assert.deepEqual([dog.name, dog.url], ['dog.png', pub('ann-id/a.png')])
  assert.equal(body.files.find(f => f.path.startsWith('tiktok/')).name, null)
  assert.equal((await route('app/api/media/route.ts', world({ fail: { 'list media': true } })).get()).status, 500, 'never an empty library for a failed read')
  assert.equal((await route('app/api/media/route.ts', world(), null).get()).status, 401)
})

test('a file goes only when it is yours and nothing would break', async () => {
  const file = 'app/api/media/route.ts', path = 'ann-id/a.png', url = pub(path)
  const old = new Date(Date.now() - 9 * 864e5).toISOString()
  const post = more => ({ id: 'p1', user_id: ANN.id, status: 'published', published_at: old, media_urls: [url], evergreen: false, is_recurring: false, is_template: false, created_at: old, ...more })
  const tryIt = async (more, body = { path }, user = ANN, fail) => {
    const db = world({ more, fail }), res = await route(file, db, user).del(body)
    return { status: res.status, error: res.body.error, there: db.files.media.includes(path), named: db.tables.media_items.length }
  }
  assert.deepEqual(await tryIt({}), { status: 200, error: undefined, there: false, named: 0 })
  assert.equal((await tryIt({ posts: [post()] })).status, 200, 'a post that went out long ago')

  for (const [why, more] of Object.entries({
    'post waiting': { posts: [post({ status: 'scheduled', published_at: null })] },
    'post failed': { posts: [post({ status: 'failed', published_at: null })] },
    'a teammate’s post': { posts: [post({ user_id: BEN.id, status: 'scheduled', published_at: null })] },
    'repeating post': { posts: [post({ is_recurring: true })] },
    'TikTok waiting': { tiktok_posts: [{ id: 't', user_id: ANN.id, status: 'scheduled', scheduled_at: null, created_at: old, video_url: null, video_storage_path: path }] },
    'Link in Bio': { bio_pages: [{ id: 'b', user_id: ANN.id, avatar_url: url }] },
    campaign: { campaigns: [{ id: 'c', user_id: ANN.id, status: 'paused', messages: [{ text: 'hi', image_url: url }] }] },
  })) {
    const r = await tryIt(more)
    assert.deepEqual([r.status, r.there, r.named], [409, true, 1], why); assert.ok(r.error, why)
  }
  assert.equal((await tryIt({ campaigns: [{ id: 'c', user_id: ANN.id, status: 'ended', messages: [{ image_url: url }] }] })).status, 200)

  for (const table of ['posts', 'tiktok_posts', 'bio_pages', 'campaigns']) {
    const r = await tryIt({}, { path }, ANN, { [`select ${table}`]: true })
    assert.deepEqual([r.status, r.there], [500, true], `${table} could not be read, so the file stays`)
  }
  for (const body of [{ path: 'ben-id/b.png' }, { path: 'ann-id/../ben-id/b.png' }, { path: 7 }, {}, null]) assert.equal((await tryIt({}, body)).status, 404)
  assert.deepEqual([(await tryIt({}, { path }, BEN)).status, (await tryIt({}, { path }, null)).status], [404, 401])
})
