#!/usr/bin/env node
/**
 * Tests for the AI Video Editor's upload (lib/gemini-upload.ts and its route):
 * Gemini gets the same request Google's own library makes, a few videos at once
 * are never held in memory, every copy is deleted, and a failed edit is given back.
 * Against a pretend storage and a pretend Gemini; nothing leaves this machine.
 *
 *   node scripts/test-gemini-upload.mjs
 */
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { Worker } from 'node:worker_threads'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, loadWith, repoRoot } from './lib/load-ts.mjs'

// A temporary folder of its own: another test keeps videos in the usual one.
const own = mkdtempSync(join(tmpdir(), 'gemini-upload-'))
process.env.TMPDIR = process.env.TEMP = process.env.TMP = own
process.on('exit', () => rmSync(own, { recursive: true, force: true }))

const { GoogleAIFileManager } = createRequire(import.meta.url)('@google/generative-ai/server')
const { giveToGemini, GIVE_MS } = loadTs(`${repoRoot}/lib/gemini-upload.ts`)
const realFetch = globalThis.fetch
const FOLDER = join(tmpdir(), 'socialmate-videos')
const kept = () => (existsSync(FOLDER) ? readdirSync(FOLDER).length : 0)
const MP4 = randomBytes(300_000)

/** Storage and Gemini in one. `states` is what Gemini says about the file, one answer at a time. */
async function google({ states = ['ACTIVE'], refuse = false } = {}) {
  const got = []
  const about = () => ({ name: 'files/abc', uri: 'https://files/abc', mimeType: 'video/mp4', state: states.length > 1 ? states.shift() : states[0] })
  const server = createServer((req, res) => {
    const parts = []
    req.on('data', d => parts.push(d))
    req.on('end', () => {
      got.push({ method: req.method, url: req.url, headers: req.headers, body: Buffer.concat(parts) })
      if (req.url === '/stored.mp4') { res.writeHead(200, { 'content-type': 'video/mp4', 'content-length': MP4.length }); return res.end(MP4) }
      const uploading = req.url.startsWith('/upload/')
      res.writeHead(uploading && refuse ? 400 : 200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(uploading && refuse ? { error: { message: 'Unsupported video' } } : uploading ? { file: about() } : req.method === 'DELETE' ? {} : about()))
    })
  })
  await new Promise(r => server.listen(0, r))
  const base = `http://localhost:${server.address().port}`
  globalThis.fetch = (url, init) => realFetch(String(url).replace(/^https?:\/\/(?!localhost)[^/]+/, base), init)
  return { base, got, close: () => { server.close(); server.closeAllConnections(); globalThis.fetch = realFetch } }
}

test("Gemini gets the request Google's own library makes, byte for byte", async t => {
  const g = await google()
  t.after(g.close)
  await new GoogleAIFileManager('key').uploadFile(MP4, { mimeType: 'video/quicktime', displayName: 'socialmate-edit' })
  const file = await giveToGemini('key', new Blob([MP4], { type: 'video/mp4' }), 'video/quicktime')
  assert.equal(file.name, 'files/abc')
  const [theirs, ours] = g.got.map(({ method, url, headers, body }) => {
    const [, edge] = /^multipart\/related; boundary=(.+)$/.exec(headers['content-type'])
    assert.equal(headers['content-length'], String(body.length), 'with its length')
    return { method, url, key: headers['x-goog-api-key'], how: headers['x-goog-upload-protocol'], body: body.toString('latin1').replaceAll(edge, 'EDGE') }
  })
  assert.deepEqual({ ...ours, body: ours.body.length }, { ...theirs, body: theirs.body.length })
  assert.ok(ours.body === theirs.body, 'the same bytes')
})

test('a video Gemini refuses says why, and never the key', async t => {
  const g = await google({ refuse: true })
  t.after(g.close)
  await assert.rejects(giveToGemini('key-123', new Blob([MP4]), 'video/mp4'), err => /400.*Unsupported video/.test(err.message) && !err.message.includes('key-123'))
})

/** The real route, with its sign-in, allowance and model stubbed. */
function route(g, { plan = '{"cuts":[{"start":1,"end":2}],"captions":[]}', broken = false } = {}) {
  const removed = []
  let released = 0
  const { POST } = loadWith(`${repoRoot}/app/api/video-edit/analyze/route.ts`, {
    'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [] }) },
    '@supabase/ssr': { createServerClient: () => ({}) },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user: { id: 'u1', email: 'ann@example.com' } } }) },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => ({ storage: { from: () => ({
      getPublicUrl: () => ({ data: { publicUrl: `${g.base}/stored.mp4` } }),
      remove: async paths => { removed.push(...paths); return { error: null } },
    }) } }) },
    '@/lib/gemini': { ...loadTs(`${repoRoot}/lib/gemini.ts`), geminiModel: () => ({ generateContent: async () => { if (broken) throw new Error('busy'); return { response: { text: () => plan } } } }) },
    '@/lib/video-edit-server': { EditLimitError: class extends Error {}, reserveVideoEdit: async () => ({ source: 'plan', release: async () => { released++ } }) },
  })
  const ask = () => POST({ json: async () => ({ path: 'u1/clip.mp4', duration: 20, type: 'video/mp4' }) })
  return { ask, removed, released: () => released }
}

test('an edit comes back, and every copy of the video is gone', async t => {
  process.env.GEMINI_API_KEY = 'key'
  const g = await google({ states: ['PROCESSING', 'ACTIVE'] })
  t.after(g.close)
  const r = route(g), before = kept()
  const { status, body } = await r.ask()
  assert.equal(status, 200, JSON.stringify(body))
  assert.ok(body.plan.keep.length >= 1)
  assert.deepEqual([r.removed, r.released()], [['u1/clip.mp4'], 0])
  assert.deepEqual(g.got.map(c => `${c.method} ${c.url}`), ['GET /stored.mp4', 'POST /upload/v1beta/files', 'GET /v1beta/files/abc', 'DELETE /v1beta/files/abc'])
  assert.equal(kept(), before, 'nothing left on the disk')
})

test('an edit that fails anywhere is given back, and every copy is gone', async t => {
  process.env.GEMINI_API_KEY = 'key'
  for (const [what, options, more] of [['refused', { refuse: true }, {}], ['unreadable', { states: ['FAILED'] }, {}], ['no answer', {}, { broken: true }]]) {
    const g = await google(options)
    t.after(g.close)
    const r = route(g, more), before = kept()
    const { status, body } = await r.ask()
    assert.equal(status, 502, what)
    assert.match(body.error, /Your edit was not used/, what)
    assert.deepEqual([r.removed, r.released()], [['u1/clip.mp4'], 1], what)
    assert.equal(kept(), before, what)
    assert.equal(g.got.some(c => c.method === 'DELETE'), what !== 'refused', what)
  }
})

test('an edit is always given back before anything in between hangs up, and the question gets a fair share', () => {
  const source = readFileSync(`${repoRoot}/app/api/video-edit/analyze/route.ts`, 'utf8')
  const number = name => Number(new RegExp(`${name} = ([\\d_]+)`).exec(source)[1].replace(/_/g, ''))
  const { READ_MS } = loadTs(`${repoRoot}/lib/publish/files.ts`)
  // The last look at the file can start just before READY_BY_MS.
  const ready = Math.max(READ_MS + GIVE_MS, number('READY_BY_MS')) + 2_000 + number('FILE_CALL_MS')
  assert.ok(number('ANSWER_BY_MS') - ready >= 30_000, `${number('ANSWER_BY_MS') - ready} ms left to ask in`)
  assert.match(source, /ANSWER_BY_MS - \(Date\.now\(\) - started\), ASK_ATTEMPT_MS/)
  const most = number('ANSWER_BY_MS') + number('FILE_CALL_MS') // the copies are deleted before the answer goes out
  assert.ok(most < number('maxDuration') * 1000, `${most} ms of ${number('maxDuration')} s`)
})

// In a thread of its own, so what it holds isn't counted. It takes 50 MB a second.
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
    req.on('end', () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"file":{"name":"files/a","state":"ACTIVE"}}') })
  }).listen(0, function () { parentPort.postMessage(this.address().port) })`

test('four 40 MB videos at once are never held in memory', async t => {
  const others = new Worker(SLOW, { eval: true })
  t.after(() => others.terminate())
  const base = `http://localhost:${await new Promise(r => others.once('message', r))}`
  const { fetchVideo, dropVideo } = loadTs(`${repoRoot}/lib/publish/video-file.ts`)
  const before = process.memoryUsage().arrayBuffers
  let most = 0
  const timer = setInterval(() => { most = Math.max(most, process.memoryUsage().arrayBuffers - before) }, 5)
  await Promise.all(Array.from({ length: 4 }, async (_, i) => {
    const video = await fetchVideo(`${base}/v${i}.mp4`)
    await giveToGemini('key', video, 'video/mp4', base)
    await dropVideo(video)
  }))
  clearInterval(timer)
  assert.ok(most < 100 * 1024 * 1024, `held ${Math.round(most / 1024 / 1024)} MB of 160`)
})
