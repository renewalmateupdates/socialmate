#!/usr/bin/env node
/**
 * One real AI edit: a video from this computer goes to the real Gemini through the
 * site's own route, and the cuts it picks come back. scripts/test-gemini-upload.mjs does
 * the same with a pretend Gemini on every test run; this one needs a working key.
 *
 *   node scripts/check-gemini-upload.mjs VIDEO SECONDS
 *
 * GEMINI_API_KEY comes from .env.local. It costs about a cent. Nothing in our database
 * or storage is touched, and the route deletes Google's copy when it is done.
 */
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { loadWith, repoRoot } from './lib/load-ts.mjs'

const [video, seconds] = process.argv.slice(2)
if (!video || !(Number(seconds) > 0)) { console.error('Give it a video and how long it is: node scripts/check-gemini-upload.mjs clip.mp4 60'); process.exit(1) }
try { process.loadEnvFile(join(repoRoot, '.env.local')) } catch {}

const size = statSync(video).size
const server = createServer((_, res) => { res.writeHead(200, { 'content-type': 'video/mp4', 'content-length': size }); createReadStream(video).pipe(res) })
await new Promise(ready => server.listen(0, '127.0.0.1', ready))

let given = 0
const { POST } = loadWith('app/api/video-edit/analyze/route.ts', {
  'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
  'next/headers': { cookies: async () => ({ getAll: () => [] }) },
  '@supabase/ssr': { createServerClient: () => ({}) },
  '@/lib/mfa': { getSignedInUser: async () => ({ data: { user: { id: 'check', email: 'check@example.com' } } }) },
  '@/lib/supabase-admin': { getSupabaseAdmin: () => ({ storage: { from: () => ({
    getPublicUrl: () => ({ data: { publicUrl: `http://127.0.0.1:${server.address().port}/video.mp4` } }),
    remove: async () => ({ error: null }),
  }) } }) },
  '@/lib/video-edit-server': { EditLimitError: class extends Error {}, reserveVideoEdit: async () => ({ source: 'plan', release: async () => { given++ } }) },
})

const before = process.memoryUsage().rss, began = Date.now()
let most = before
const timer = setInterval(() => { most = Math.max(most, process.memoryUsage().rss) }, 10)
const { status, body } = await POST({ json: async () => ({ path: 'check/video.mp4', duration: Number(seconds), type: 'video/mp4' }) })
clearInterval(timer)
server.close()

console.log(`${(size / 1048576).toFixed(1)} MB, ${((Date.now() - began) / 1000).toFixed(0)} seconds, ${((most - before) / 1048576).toFixed(0)} MB more memory at most.`)
if (status === 200) console.log(`It works: Gemini kept ${body.plan.keep.length} parts and wrote ${body.plan.captions.length} captions.`)
else { console.error(`It did not work (${status}): ${body.error}${given ? ' The edit was given back.' : ''}`); process.exitCode = 1 }
