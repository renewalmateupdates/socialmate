#!/usr/bin/env node
/**
 * Tests for video posting to X, LinkedIn and Bluesky (lib/publish/video.ts and
 * the three publishers' upload flows), against mocked platform APIs: the
 * request sequence each platform documents, the processing wait and its
 * deadline, and publishToAll sending to every platform at once. Then the file
 * itself (video-file.ts), through a real server: every byte arrives, and a video
 * is never held in memory.
 *
 *   node scripts/test-publish-video.mjs
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { Worker } from 'node:worker_threads'
import test from 'node:test'
import assert from 'node:assert/strict'

// A temporary folder of its own: another test keeps videos in the usual one.
const ownTemp = mkdtempSync(join(tmpdir(), 'publish-video-'))
process.env.TMPDIR = process.env.TEMP = process.env.TMP = ownTemp
process.on('exit', () => rmSync(ownTemp, { recursive: true, force: true }))

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')

// Loads lib/**/*.ts as the app would. '@/lib/x' and './x' (inside lib/publish)
// resolve to the real files; stubs replace whatever touches a database.
const stubs = {
  '@/lib/supabase-admin': { getSupabaseAdmin: () => { throw new Error('no db in tests') } },
  '@/lib/plan': { resolveWorkspacePlan: async () => 'free' },
}
const cache = new Map()
let fresh = 0
function load(rel, extraStubs = {}) {
  // A load with its own stubs is never shared: each test gets its own copy.
  const key = Object.keys(extraStubs).length ? `${rel}#${++fresh}` : rel
  if (cache.has(key)) return cache.get(key).exports
  const source = readFileSync(join(root, rel), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  cache.set(key, mod)
  const dir = dirname(rel)
  const localRequire = (id) => {
    if (extraStubs[id]) return extraStubs[id]
    if (stubs[id]) return stubs[id]
    if (id.startsWith('@/lib/')) return load(`lib/${id.slice('@/lib/'.length)}.ts`)
    if (id.startsWith('./')) return load(`${dir}/${id.slice(2)}.ts`)
    return require(id)
  }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, localRequire)
  return mod.exports
}

const video = load('lib/publish/video.ts')
const { fetchVideo, videoInfo } = load('lib/publish/video-file.ts')
const { formBody } = load('lib/publish/http.ts')
const { uploadXVideo } = load('lib/publish/twitter.ts')
const { uploadBlueskyVideo, blueskyParts, pdsFromDidDoc } = load('lib/publish/bluesky.ts')
const { uploadLinkedInVideo } = load('lib/publish/linkedin.ts')

// ── fetch mock ──────────────────────────────────────────────────────────────
function mockFetch(handler) {
  const calls = []
  globalThis.fetch = async (url, init = {}) => {
    const call = { url: String(url), method: init.method ?? 'GET', headers: init.headers ?? {}, body: init.body }
    calls.push(call)
    const out = await handler(call)
    const status = out.status ?? 200
    const body = status === 204 || out.body === undefined ? null : JSON.stringify(out.body)
    return new Response(body, { status, headers: out.headers })
  }
  return calls
}
const realFetch = globalThis.fetch
/** What the other side reads from a form we sent. */
const formOf = body => new Response(body, { headers: { 'content-type': body.type } }).formData()
test.afterEach(() => { globalThis.fetch = realFetch })

const clip = (n = 10) => new Blob([new Uint8Array(Array.from({ length: n }, (_, i) => i))], { type: 'video/mp4' })

// ── MP4 boxes ───────────────────────────────────────────────────────────────
function box(type, ...payloads) {
  const body = Buffer.concat(payloads.map(p => Buffer.from(p)))
  const head = Buffer.alloc(8)
  head.writeUInt32BE(8 + body.length, 0)
  head.write(type, 4, 'latin1')
  return Buffer.concat([head, body])
}
function mvhd(timescale, duration) {
  const b = Buffer.alloc(100)
  b.writeUInt32BE(timescale, 12)
  b.writeUInt32BE(duration, 16)
  return box('mvhd', b)
}
function tkhd(width, height, turned = false) {
  const b = Buffer.alloc(84)
  // matrix at 40: a, b, u, c, d, v, x, y, w
  const m = turned ? [0, 0x10000, 0, -0x10000, 0, 0, 0, 0, 0x40000000] : [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000]
  m.forEach((v, i) => b.writeInt32BE(v, 40 + i * 4))
  b.writeUInt32BE(width * 65536, 76)
  b.writeUInt32BE(height * 65536, 80)
  return box('tkhd', b)
}
const mp4 = (...moovChildren) => new Uint8Array(Buffer.concat([box('ftyp', Buffer.from('isom')), box('moov', ...moovChildren), box('mdat', Buffer.alloc(16))]))

test('which media is a video', () => {
  assert.equal(video.isVideoUrl('https://x.supabase.co/media/u/1.mp4'), true)
  assert.equal(video.isVideoUrl('https://x.supabase.co/media/u/1.MOV?token=a'), true)
  assert.equal(video.isVideoUrl('https://x.supabase.co/media/u/1.jpg'), false)
  assert.equal(video.firstVideo(['a.png', 'b.mp4', 'c.mov']), 'b.mp4')
  assert.equal(video.firstVideo(undefined), null)
})

test('MP4 size and length, with a phone video stored sideways reading upright', () => {
  assert.deepEqual(video.mp4Info(mp4(mvhd(1000, 26000), box('trak', tkhd(1080, 1920)))), { durationSec: 26, width: 1080, height: 1920 })
  assert.deepEqual(video.mp4Info(mp4(mvhd(600, 1200), box('trak', tkhd(1920, 1080, true)))), { durationSec: 2, width: 1080, height: 1920 })
  // An audio track first (0 x 0) is skipped for the video track after it.
  assert.deepEqual(video.mp4Info(mp4(box('trak', tkhd(0, 0)), box('trak', tkhd(1280, 720)))), { width: 1280, height: 720 })
  assert.deepEqual(video.mp4Info(new Uint8Array([1, 2, 3])), {})
})

test('a video over the cap is refused before it is read', async () => {
  mockFetch(() => ({ body: {}, headers: { 'content-length': String(60 * 1024 * 1024) } }))
  await assert.rejects(fetchVideo('https://s/v.mp4'), /60 MB\. SocialMate sends videos up to 50 MB/)
})

test('a stored video with no video content type is typed by its extension', async () => {
  globalThis.fetch = async () => new Response(new Uint8Array([0, 1, 2]), { headers: { 'content-type': 'application/octet-stream' } })
  const v = await fetchVideo('https://s/clip.mov')
  assert.equal(v.type, 'video/quicktime')
  assert.equal(v.size, 3)
})

// ── X ────────────────────────────────────────────────────────────────────────
test('X: initialize, append in order, finalize, then wait for processing', async () => {
  let polls = 0
  const calls = mockFetch(({ url }) => {
    if (url.endsWith('/initialize')) return { body: { data: { id: '77' } } }
    if (url.includes('/append')) return { status: 204 }
    if (url.endsWith('/finalize')) return { body: { data: { id: '77', processing_info: { state: 'pending', check_after_secs: 1 } } } }
    if (url.includes('command=STATUS')) { polls++; return { body: { data: { processing_info: { state: 'succeeded' } } } } }
    return { status: 404 }
  })
  const id = await uploadXVideo('tok', clip(10), Date.now() + 10_000)
  assert.equal(id, '77')
  assert.equal(polls, 1)
  const init = JSON.parse(calls[0].body)
  assert.deepEqual(init, { media_type: 'video/mp4', total_bytes: 10, media_category: 'tweet_video' })
  assert.equal((await formOf(calls[1].body)).get('segment_index'), '0')
  assert.equal(calls[0].headers.Authorization, 'Bearer tok')
})

test('X: a failed processing state fails with X\'s reason', async () => {
  mockFetch(({ url }) => {
    if (url.endsWith('/initialize')) return { body: { data: { id: '9' } } }
    if (url.includes('/append')) return { status: 204 }
    return { body: { data: { processing_info: { state: 'failed', error: { message: 'unsupported codec' } } } } }
  })
  await assert.rejects(uploadXVideo('tok', clip(4), Date.now() + 10_000), /X could not process this video: unsupported codec/)
})

test('X: still processing at the deadline asks for a retry, without waiting it out', async () => {
  mockFetch(({ url }) => {
    if (url.endsWith('/initialize')) return { body: { data: { id: '9' } } }
    if (url.includes('/append')) return { status: 204 }
    return { body: { data: { processing_info: { state: 'in_progress', check_after_secs: 5 } } } }
  })
  const started = Date.now()
  await assert.rejects(uploadXVideo('tok', clip(4), Date.now() + 1000), err => err.name === 'VideoStillProcessing' && err.retryable === true && /X is still processing/.test(err.message))
  assert.ok(Date.now() - started < 1000)
})

test('X: a refused upload carries its HTTP status for the publisher to explain', async () => {
  mockFetch(() => ({ status: 403, body: { title: 'Forbidden', detail: 'missing scope' } }))
  await assert.rejects(uploadXVideo('tok', clip(4), Date.now() + 1000), err => err.status === 403 && /initialize failed: missing scope/.test(err.message))
})

// ── Bluesky ──────────────────────────────────────────────────────────────────
test('Bluesky: the PDS comes from the DID document', () => {
  assert.equal(pdsFromDidDoc({ service: [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: 'https://morel.us-east.host.bsky.network' }] }), 'https://morel.us-east.host.bsky.network')
  assert.equal(pdsFromDidDoc(null), null)
})

test('Bluesky: parts cover every byte once, numbered from 1', () => {
  assert.deepEqual(blueskyParts(10, 4), [
    { partNumber: 1, start: 0, end: 4 }, { partNumber: 2, start: 4, end: 8 }, { partNumber: 3, start: 8, end: 10 },
  ])
  assert.deepEqual(blueskyParts(8, 4).length, 2)
})

test('Bluesky: service token for the PDS, start, each part, finish, then the job\'s blob', async () => {
  const blob = { $type: 'blob', ref: { $link: 'bafk' }, mimeType: 'video/mp4', size: 10 }
  const parts = []
  const calls = mockFetch(({ url, body }) => {
    if (url.includes('getServiceAuth')) return { body: { token: 'svc' } }
    if (url.endsWith('startUpload')) return { body: { jobId: 'j1', partSizeBytes: 4, partCount: 3, expiresAt: 'x' } }
    if (url.includes('uploadPart')) { parts.push([new URL(url).searchParams.get('partNumber'), body.size]); return { body: { partNumber: 1, sizeBytes: body.size } } }
    if (url.endsWith('finishUpload')) return { body: { completedJobId: 'j2', jobStatus: { jobId: 'j1', did: 'd', state: 'JOB_STATE_ENCODING' } } }
    if (url.includes('getJobStatus')) return { body: { jobStatus: { jobId: 'j2', did: 'd', state: 'JOB_STATE_COMPLETED', blob } } }
    return { status: 404 }
  })
  const got = await uploadBlueskyVideo('acc', 'https://morel.us-east.host.bsky.network/', clip(10), Date.now() + 10_000)
  assert.deepEqual(got, blob)
  const auth = new URL(calls[0].url)
  assert.equal(auth.origin, 'https://morel.us-east.host.bsky.network')
  assert.equal(auth.searchParams.get('aud'), 'did:web:morel.us-east.host.bsky.network')
  assert.equal(auth.searchParams.get('lxm'), 'com.atproto.repo.uploadBlob')
  assert.match(auth.searchParams.get('exp'), /^\d+$/)
  assert.deepEqual(parts, [['1', 4], ['2', 4], ['3', 2]])
  // The poll uses the id finishUpload hands back (a duplicate upload reuses an earlier job).
  assert.equal(new URL(calls.at(-1).url).searchParams.get('jobId'), 'j2')
  assert.equal(calls.find(c => c.url.endsWith('startUpload')).headers.Authorization, 'Bearer svc')
})

test('Bluesky: a failed job fails with Bluesky\'s reason', async () => {
  mockFetch(({ url }) => {
    if (url.includes('getServiceAuth')) return { body: { token: 'svc' } }
    if (url.endsWith('startUpload')) return { body: { jobId: 'j1', partSizeBytes: 10, partCount: 1 } }
    if (url.includes('uploadPart')) return { body: {} }
    return { body: { completedJobId: 'j1', jobStatus: { state: 'JOB_STATE_FAILED', failureCode: 'validation_failure' } } }
  })
  await assert.rejects(uploadBlueskyVideo('acc', 'https://pds.example', clip(10), Date.now() + 10_000), /Bluesky could not process this video: validation_failure/)
})

test('Bluesky: an upload plan that doesn\'t add up is refused before sending parts', async () => {
  const calls = mockFetch(({ url }) => {
    if (url.includes('getServiceAuth')) return { body: { token: 'svc' } }
    return { body: { jobId: 'j1', partSizeBytes: 4, partCount: 7 } }
  })
  await assert.rejects(uploadBlueskyVideo('acc', 'https://pds.example', clip(10), Date.now() + 10_000), /upload plan/)
  assert.equal(calls.filter(c => c.url.includes('uploadPart')).length, 0)
})

// ── LinkedIn ─────────────────────────────────────────────────────────────────
test('LinkedIn: registers a feedshare-video asset, uploads it, waits for AVAILABLE', async () => {
  const calls = mockFetch(({ url, method }) => {
    if (url.includes('registerUpload')) return { body: { value: { asset: 'urn:li:digitalmediaAsset:C5', uploadMechanism: { 'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest': { uploadUrl: 'https://upload.linkedin/x' } } } } }
    if (method === 'PUT') return { status: 201 }
    if (url.includes('/v2/assets/C5')) return { body: { recipes: [{ recipe: 'urn:li:digitalmediaRecipe:feedshare-video', status: 'AVAILABLE' }] } }
    return { status: 404 }
  })
  const out = await uploadLinkedInVideo('tok', 'urn:li:person:abc', clip(10), Date.now() + 10_000)
  assert.deepEqual(out, { asset: 'urn:li:digitalmediaAsset:C5', ready: true })
  const reg = JSON.parse(calls[0].body)
  assert.deepEqual(reg.registerUploadRequest.recipes, ['urn:li:digitalmediaRecipe:feedshare-video'])
  assert.equal(reg.registerUploadRequest.owner, 'urn:li:person:abc')
  assert.equal(calls[1].body.size, 10)
})

test('LinkedIn: a processing error fails the post', async () => {
  mockFetch(({ url, method }) => {
    if (url.includes('registerUpload')) return { body: { value: { asset: 'urn:li:digitalmediaAsset:C6', uploadMechanism: { 'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest': { uploadUrl: 'https://upload.linkedin/x' } } } } }
    if (method === 'PUT') return { status: 201 }
    return { body: { recipes: [{ status: 'CLIENT_ERROR' }] } }
  })
  await assert.rejects(uploadLinkedInVideo('tok', 'urn:li:person:abc', clip(10), Date.now() + 10_000), /LinkedIn could not process this video \(CLIENT_ERROR\)/)
})

// ── Mastodon, Telegram, Discord ──────────────────────────────────────────────
// A stand-in database: each table answers with one row.
const dbWith = rows => ({
  getSupabaseAdmin: () => ({
    from: table => {
      const q = {
        select: () => q, eq: () => q, is: () => q, order: () => q, limit: () => q,
        maybeSingle: async () => ({ data: rows[table] ?? null, error: null }),
      }
      return q
    },
  }),
})
const videoBytes = { body: 'x', headers: { 'content-type': 'video/mp4' } }
const mastodonRows = { connected_accounts: { access_token: 'tok', platform_user_id: '1@masto.example' } }

test('Mastodon: a video is attached only after the instance finishes processing it', async () => {
  const { publishToMastodon } = load('lib/publish/mastodon.ts', { '@/lib/supabase-admin': dbWith(mastodonRows) })
  let polls = 0
  const calls = mockFetch(({ url, method }) => {
    if (url === 'https://s/v.mp4') return videoBytes
    if (url.endsWith('/api/v2/media')) return { status: 202, body: { id: 'm1' } }
    if (url.endsWith('/api/v1/media/m1')) return { status: ++polls < 2 ? 206 : 200, body: { id: 'm1' } }
    if (url.endsWith('/api/v1/statuses') && method === 'POST') return { body: { id: 's1' } }
    return { status: 404 }
  })
  assert.equal(await publishToMastodon('u', 'hello', null, undefined, ['https://s/v.mp4']), 's1')
  assert.equal(polls, 2)
  const status = JSON.parse(calls.at(-1).body)
  assert.deepEqual(status.media_ids, ['m1'])
})

test('Mastodon: a refused video fails the post instead of sending the text alone', async () => {
  const { publishToMastodon } = load('lib/publish/mastodon.ts', { '@/lib/supabase-admin': dbWith(mastodonRows) })
  const calls = mockFetch(({ url }) => {
    if (url === 'https://s/v.mp4') return videoBytes
    return { status: 422, body: { error: 'File is too big' } }
  })
  await assert.rejects(publishToMastodon('u', 'hello', null, undefined, ['https://s/v.mp4']), /Mastodon would not take the file: File is too big/)
  assert.equal(calls.filter(c => c.url.endsWith('/api/v1/statuses')).length, 0)
})

test('Mastodon: still processing at the deadline asks for a retry', async () => {
  const { uploadMastodonMedia } = load('lib/publish/mastodon.ts')
  mockFetch(({ url }) => (url.endsWith('/api/v2/media') ? { status: 202, body: { id: 'm2' } } : { status: 206, body: {} }))
  await assert.rejects(
    uploadMastodonMedia('masto.example', 'tok', new Blob(['x']), 'v.mp4', Date.now() + 100, 40),
    err => err.name === 'VideoStillProcessing' && /Mastodon is still processing/.test(err.message),
  )
})

const telegramRows = { connected_accounts: { access_token: 'bot' }, post_destinations: { destination_id: '-100' } }

test('Telegram: a video is uploaded, not fetched by address (that path stops at 20 MB)', async () => {
  const { publishToTelegram } = load('lib/publish/telegram.ts', { '@/lib/supabase-admin': dbWith(telegramRows) })
  const calls = mockFetch(({ url }) => (url === 'https://s/v.mp4' ? videoBytes : { body: { ok: true, result: { message_id: 7 } } }))
  assert.equal(await publishToTelegram('u', 'clip', undefined, ['https://s/v.mp4']), '7')
  const send = calls.at(-1)
  assert.match(send.url, /\/botbot\/sendVideo$/)
  const form = await formOf(send.body)
  assert.equal(form.get('chat_id'), '-100')
  assert.equal(form.get('caption'), 'clip')
  assert.equal(form.get('video').name, 'video.mp4')
  assert.equal(form.get('video').type, 'video/mp4')
})

test('Telegram: a photo still goes by address, and a mixed group uploads its video', async () => {
  const { publishToTelegram } = load('lib/publish/telegram.ts', { '@/lib/supabase-admin': dbWith(telegramRows) })
  const calls = mockFetch(({ url }) => (url === 'https://s/v.mp4' ? videoBytes : { body: { ok: true, result: { message_id: 8 } } }))
  await publishToTelegram('u', 'pic', undefined, ['https://s/a.png'])
  assert.match(calls.at(-1).url, /\/sendPhoto$/)
  assert.equal(JSON.parse(calls.at(-1).body).photo, 'https://s/a.png')

  globalThis.fetch = realFetch
  const group = mockFetch(({ url }) => (url === 'https://s/v.mp4' ? videoBytes : { body: { ok: true, result: [{ message_id: 9 }] } }))
  await publishToTelegram('u', 'both', undefined, ['https://s/a.png', 'https://s/v.mp4'])
  const send = group.at(-1)
  assert.match(send.url, /\/sendMediaGroup$/)
  const form = await formOf(send.body)
  const media = JSON.parse(form.get('media'))
  assert.deepEqual(media.map(m => [m.type, m.media]), [['photo', 'https://s/a.png'], ['video', 'attach://file1']])
  assert.ok(form.get('file1'))
})

const discordRows = { post_destinations: { destination_id: '123456789012345678' } }

test('Discord: a video that cannot be read fails the post; too large says what to do', async () => {
  process.env.DISCORD_BOT_TOKEN = 'test-token'
  const { publishToDiscord } = load('lib/publish/discord.ts', { '@/lib/supabase-admin': dbWith(discordRows) })
  // A file of its own: one that was just read is kept for the other platforms.
  let calls = mockFetch(() => ({ status: 404, body: {} }))
  await assert.rejects(publishToDiscord('u', 'clip', undefined, ['https://s/gone.mp4']), /The video on this post could not be read \(HTTP 404\)/)
  assert.equal(calls.filter(c => c.url.includes('discord.com')).length, 0)

  calls = mockFetch(({ url }) => (url === 'https://s/v.mp4' ? videoBytes : { status: 400, body: { code: 40005, message: 'Request entity too large' } }))
  await assert.rejects(publishToDiscord('u', 'clip', undefined, ['https://s/v.mp4']), /uploads up to 20 MB/)
})

// ── publishToAll ─────────────────────────────────────────────────────────────
function slowPublisher(name, ms, log) {
  return async () => { log.push(`start ${name}`); await new Promise(r => setTimeout(r, ms)); log.push(`end ${name}`); return `${name}-id` }
}
function loadIndex(log) {
  return load('lib/publish/index.ts', {
    './discord':   { publishToDiscord:   slowPublisher('discord', 150, log) },
    './bluesky':   { publishToBluesky:   async (...a) => ({ uri: await slowPublisher('bluesky', 150, log)(...a), cid: 'c' }) },
    './telegram':  { publishToTelegram:  slowPublisher('telegram', 150, log) },
    './mastodon':  { publishToMastodon:  slowPublisher('mastodon', 150, log) },
    './youtube':   { publishToYouTube:   slowPublisher('youtube', 150, log) },
    './linkedin':  { publishToLinkedIn:  slowPublisher('linkedin', 150, log) },
    './pinterest': { publishToPinterest: slowPublisher('pinterest', 150, log) },
    './twitter':   { publishToTwitter:   async () => { log.push('start twitter'); throw new video.VideoStillProcessing('X') } },
  })
}

test('a post with a video goes to its platforms at the same time, results in order', async () => {
  const log = []
  const { publishToAll } = loadIndex(log)
  const t0 = Date.now()
  const results = await publishToAll('u', ['bluesky', 'linkedin', 'twitter'], 'hi', {}, null, {}, ['https://s/v.mp4'])
  assert.ok(Date.now() - t0 < 280, `took ${Date.now() - t0} ms; sequential would be about 300`)
  assert.deepEqual(log.slice(0, 3).sort(), ['start bluesky', 'start linkedin', 'start twitter'])
  assert.deepEqual(results.map(r => [r.platform, r.success]), [['bluesky', true], ['linkedin', true], ['twitter', false]])
  assert.equal(results[2].retryable, true)
})

// It went one at a time until Dec 24, 2026, so a platform that hung kept the
// ones after it from being tried.
test('so does a post without a video', async () => {
  const log = []
  const { publishToAll } = loadIndex(log)
  const results = await publishToAll('u', ['bluesky', 'linkedin'], 'hi', {}, null, {}, ['https://s/a.png'])
  assert.deepEqual(log.slice(0, 2), ['start bluesky', 'start linkedin'])
  assert.deepEqual(results, [
    { platform: 'bluesky', success: true, postId: 'bluesky-id' },
    { platform: 'linkedin', success: true, postId: 'linkedin-id' },
  ])
})

test('an unknown platform still gets its "not yet available" result', async () => {
  const { publishToAll } = loadIndex([])
  const [r] = await publishToAll('u', ['myspace'], 'hi')
  assert.equal(r.success, false)
  // Joshua's call, Nov 27, 2026: say what is true now, not that it is coming.
  assert.match(r.userError, /SocialMate can't post to Myspace\. Remove it from this post\./)
})

// ── The file itself, through a real server ───────────────────────────────────
const FOLDER = join(tmpdir(), 'socialmate-videos')
const kept = () => (existsSync(FOLDER) ? readdirSync(FOLDER) : [])
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

/** Serves files by path and writes down the size and hash of everything sent to it. */
async function platform(files) {
  const got = [], reads = []
  const server = createServer((req, res) => {
    if (req.method === 'GET' && files[req.url]) {
      reads.push(req.url)
      return files[req.url](res)
    }
    const parts = []
    req.on('data', d => parts.push(d))
    req.on('end', () => {
      const body = Buffer.concat(parts)
      got.push({ url: req.url, length: req.headers['content-length'], type: req.headers['content-type'], body })
      const base = `http://localhost:${server.address().port}`
      const answer = req.url.includes('getServiceAuth') ? { token: 't' }
        : req.url.includes('startUpload') ? { jobId: 'j', partSizeBytes: 5_000_000, partCount: Math.ceil(JSON.parse(body).sizeBytes / 5_000_000) }
        : req.url.includes('finishUpload') ? { jobStatus: { blob: { ok: 1 } } }
        : req.url.includes('registerUpload') ? { value: { asset: 'urn:li:asset:1', uploadMechanism: { 'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest': { uploadUrl: `${base}/put` } } } }
        : req.url.includes('/v2/assets/') ? { recipes: [{ status: 'AVAILABLE' }] }
        : req.url.includes('/2/media') ? { data: { id: '5' } }
        : { ok: true, id: 's1', result: { message_id: 7 } }
      res.writeHead(200, { 'content-type': 'application/json', ...(req.url.includes('uploadType=resumable') ? { location: `${base}/youtube-file` } : {}) })
      res.end(JSON.stringify(answer))
    })
  })
  await new Promise(r => server.listen(0, r))
  const base = `http://localhost:${server.address().port}`
  // Everything the senders call goes to this server instead.
  globalThis.fetch = (url, init) => realFetch(String(url).replace(/^https?:\/\/(?!localhost)[^/]+/, base), init)
  return { base, got, reads, close: () => { server.close(); server.closeAllConnections() } }
}
const whole = bytes => res => { res.writeHead(200, { 'content-type': 'video/mp4', 'content-length': bytes.length }); res.end(bytes) }
/** The one file inside a form: it starts after the first blank line below its name. */
const fileIn = ({ body }, size) => { const at = body.indexOf('\r\n\r\n', body.indexOf('filename=')) + 4; return body.subarray(at, at + size) }

test('every platform gets every byte, from one read of the file', async t => {
  const bytes = randomBytes(12_345_678)
  bytes.write('\r\n\r\n', 3_000_000) // a video can hold a blank line too
  const right = sha(bytes)
  const p = await platform({ '/v.mp4': whole(bytes) })
  t.after(p.close)
  const url = `${p.base}/v.mp4`
  const db = { '@/lib/supabase-admin': dbWith({ ...mastodonRows, post_destinations: { destination_id: '123456789012345678' } }) }
  const file = await fetchVideo(url)
  assert.equal(file.size, bytes.length)
  assert.equal(file.type, 'video/mp4')

  await uploadXVideo('tok', file, Date.now() + 10_000)
  const x = p.got.filter(g => g.url.endsWith('/append'))
  assert.equal(x.length, 3)
  assert.equal(sha(Buffer.concat(x.map((g, i) => fileIn(g, Math.min(4 * 1024 * 1024, bytes.length - i * 4 * 1024 * 1024))))), right, 'X, in 4 MB pieces')

  await uploadBlueskyVideo('acc', 'https://pds.example', file, Date.now() + 10_000)
  assert.equal(sha(Buffer.concat(p.got.filter(g => g.url.includes('uploadPart')).map(g => g.body))), right, 'Bluesky, in parts')

  await uploadLinkedInVideo('tok', 'urn:li:person:a', file, Date.now() + 10_000)
  const put = p.got.find(g => g.url === '/put')
  assert.deepEqual([sha(put.body), put.length, put.type], [right, String(bytes.length), 'application/octet-stream'], 'LinkedIn, with its length')

  const { publishToMastodon } = load('lib/publish/mastodon.ts', db)
  await publishToMastodon('u', 'hello', null, undefined, [url])
  assert.equal(sha(fileIn(p.got.find(g => g.url === '/api/v2/media'), bytes.length)), right, 'Mastodon')

  const { publishToTelegram } = load('lib/publish/telegram.ts', { '@/lib/supabase-admin': dbWith(telegramRows) })
  await publishToTelegram('u', 'hello', undefined, [url])
  assert.equal(sha(fileIn(p.got.find(g => g.url.endsWith('/sendVideo')), bytes.length)), right, 'Telegram')

  process.env.DISCORD_BOT_TOKEN = 'test-token'
  const { publishToDiscord } = load('lib/publish/discord.ts', db)
  await publishToDiscord('u', 'hello', undefined, [url])
  assert.equal(sha(fileIn(p.got.at(-1), bytes.length)), right, 'Discord')

  const { publishToYouTube } = load('lib/publish/youtube.ts', {
    '@/lib/supabase-admin': dbWith({ connected_accounts: { id: 'a', access_token: 'tok', expires_at: '2099-01-01T00:00:00Z' } }),
    '@/lib/youtube-limits': { reserveYouTubeUpload: async () => ({ release: async () => {} }) },
  })
  await publishToYouTube('u', 'hello', null, undefined, [url])
  const youtube = p.got.find(g => g.url === '/youtube-file')
  assert.deepEqual([sha(youtube.body), youtube.length, youtube.type], [right, String(bytes.length), 'video/mp4'], 'YouTube, with its length')
  assert.deepEqual(p.reads, ['/v.mp4'], 'one read for all seven')
})

// Storage and Telegram, in a thread of their own so what they hold isn't counted.
// Telegram takes each video at 50 MB a second: a slow receiver is what fills memory.
const SLOW = `
  const { parentPort } = require('node:worker_threads')
  const piece = Buffer.alloc(1048576, 7)
  require('node:http').createServer((req, res) => {
    if (req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'video/mp4', 'content-length': piece.length * 40 })
      let left = 40
      const next = () => { while (left-- > 0) if (!res.write(piece)) return void res.once('drain', next); res.end() }
      return next()
    }
    req.on('data', d => { req.pause(); setTimeout(() => req.resume(), d.length / 52428.8) })
    req.on('end', () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"result":{"message_id":7}}') })
  }).listen(0, function () { parentPort.postMessage(this.address().port) })`

test('five 40 MB videos at once are never held in memory', async t => {
  const others = new Worker(SLOW, { eval: true })
  t.after(() => others.terminate())
  const base = `http://localhost:${await new Promise(r => others.once('message', r))}`
  globalThis.fetch = (url, init) => realFetch(String(url).replace('https://api.telegram.org', base), init)
  const { publishToTelegram } = load('lib/publish/telegram.ts', { '@/lib/supabase-admin': dbWith(telegramRows) })
  const before = process.memoryUsage().arrayBuffers
  let most = 0
  const timer = setInterval(() => { most = Math.max(most, process.memoryUsage().arrayBuffers - before) }, 5)
  await Promise.all(Array.from({ length: 5 }, (_, i) => publishToTelegram('u', 'hello', undefined, [`${base}/v${i}.mp4`])))
  clearInterval(timer)
  // 200 MB of video. Held whole it was over 400 MB, and as a form or with fetch's own copy, 200.
  assert.ok(most < 120 * 1024 * 1024, `held ${Math.round(most / 1024 / 1024)} MB`)
})

test('a form is sent exactly as fetch would send it', async () => {
  const form = new FormData()
  form.append('text', 'one\ntwo\r\nthree\rfour "five" \u{1F98A} --boundary--')
  form.append('a "name"\nin two', '')
  form.append('file', new Blob([randomBytes(70_000)], { type: 'video/mp4' }), 'my "clip"\n1.mp4')
  form.append('file', new Blob(['no type']))
  const theirs = new Response(form)
  const [, edge] = /boundary=(.+)$/.exec(theirs.headers.get('content-type'))
  const ours = formBody(form)
  const [, ourEdge] = /^multipart\/form-data; boundary=(.+)$/.exec(ours.type)
  const plain = (bytes, name) => Buffer.from(Buffer.from(bytes).toString('latin1').replaceAll(name, 'EDGE'), 'latin1')
  assert.ok(plain(await ours.arrayBuffer(), ourEdge).equals(plain(await theirs.arrayBuffer(), edge)))
  assert.notEqual(formBody(form).type, ours.type, 'a new boundary each time')
})

test('a request with a file refuses a redirect; one without still follows it', async t => {
  const server = createServer((req, res) => {
    req.resume()
    if (req.url === '/new') return res.end('{"ok":true}')
    res.writeHead(307, { location: '/new' }); res.end()
  })
  await new Promise(r => server.listen(0, r))
  t.after(() => { server.close(); server.closeAllConnections() })
  const old = `http://localhost:${server.address().port}/old`
  const { call } = load('lib/publish/http.ts')
  assert.equal((await call('X', old, { method: 'POST', body: '{}' })).status, 200)
  await assert.rejects(call('X', old, { method: 'POST', body: new Blob(['v']) }), err => err.retryable === true)
})

test('a video over the limit, cut off or empty leaves nothing behind', async t => {
  const p = await platform({
    '/long.mp4': res => { res.writeHead(200, { 'content-type': 'video/mp4' }); for (let i = 0; i < 40; i++) res.write(Buffer.alloc(100_000)); res.end() },
    '/cut.mp4': res => { res.writeHead(200, { 'content-type': 'video/mp4', 'content-length': 1_000_000 }); res.write(Buffer.alloc(400_000)); setTimeout(() => res.destroy(), 20) },
    '/empty.mp4': whole(Buffer.alloc(0)),
  })
  t.after(p.close)
  const before = kept().length
  await assert.rejects(fetchVideo(`${p.base}/long.mp4`, 2 * 1024 * 1024), /over 2 MB, the most SocialMate sends/)
  await assert.rejects(fetchVideo(`${p.base}/cut.mp4`), err => err.retryable === true && /could not be read just now/.test(err.message))
  await assert.rejects(fetchVideo(`${p.base}/empty.mp4`), err => err.retryable === true)
  assert.equal(kept().length, before)
})

test('a file left by a server that stopped is cleared, and one in use is not', async t => {
  mkdirSync(FOLDER, { recursive: true })
  const old = join(FOLDER, randomUUID()), fresh = join(FOLDER, randomUUID())
  writeFileSync(old, 'x'); writeFileSync(fresh, 'x')
  utimesSync(old, new Date(Date.now() - 16 * 60_000), new Date(Date.now() - 16 * 60_000))
  const p = await platform({ '/a.mp4': whole(Buffer.from('abc')) })
  t.after(p.close)
  await fetchVideo(`${p.base}/a.mp4`)
  assert.deepEqual([existsSync(old), existsSync(fresh)], [false, true])
})

test('platforms sharing a post read its video once', async t => {
  const p = await platform({ '/shared.mp4': whole(Buffer.from('abcdef')) })
  t.after(p.close)
  const files = await Promise.all(Array.from({ length: 5 }, () => fetchVideo(`${p.base}/shared.mp4`)))
  assert.equal(p.reads.length, 1)
  for (const file of files) assert.equal(await file.text(), 'abcdef')
})

test('size and length read from disk match the whole file, wherever its index is', async () => {
  const index = box('moov', mvhd(1000, 26000), box('trak', tkhd(1080, 1920)))
  const data = box('mdat', randomBytes(300_000))
  const large = Buffer.concat([Buffer.from([0, 0, 0, 1]), Buffer.from('mdat'), Buffer.alloc(8), randomBytes(50)])
  large.writeBigUInt64BE(BigInt(large.length), 8)
  const cases = [
    Buffer.concat([box('ftyp', Buffer.from('isom')), index, data]), // ready to stream
    Buffer.concat([box('ftyp', Buffer.from('isom')), data, index]), // as phones record
    Buffer.concat([large, index]), // a 64-bit size
    Buffer.concat([data, index.subarray(0, index.length - 9)]), // cut short
    Buffer.from([1, 2, 3]), Buffer.alloc(0), randomBytes(5000),
  ]
  for (const [i, bytes] of cases.entries()) {
    assert.deepEqual(await videoInfo(new Blob([bytes])), video.mp4Info(new Uint8Array(bytes)), `case ${i}`)
  }
  assert.deepEqual(await videoInfo(new Blob([cases[1]])), { durationSec: 26, width: 1080, height: 1920 })
})
