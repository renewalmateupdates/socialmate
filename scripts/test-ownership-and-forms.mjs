#!/usr/bin/env node
/**
 * Whose is it, and who may send it (Dec 24, 2026).
 *
 *   node scripts/test-ownership-and-forms.mjs
 *
 * Runs the real routes against a made-up database: a file, a workspace, a
 * project and a partner account answer only to the person they belong to, and a
 * form anyone can send can't be used to flood inboxes or to put markup in ours.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const read = p => readFileSync(join(repoRoot, p), 'utf8')
const ANN = { id: 'ann-id', email: 'ann@example.com' }
const BEN = { id: 'ben-id', email: 'ben@example.com' }

/** Runs a route file as `user`, against `db`. Returns its handlers and the mail it sent. */
function route(file, { db, user = null, stripe = {} }) {
  const sent = []
  const mail = { sendMail: async m => { sent.push(m); return { error: null } }, REPLY_TO: 'r@example.com', logIfRejected: async (_l, p) => p, FROM_JOSHUA: 'j' }
  const answer = (body, init) => ({ status: init?.status ?? 200, body })
  const mod = loadWith(file, {
    'next/server': { NextResponse: { json: answer, redirect: url => ({ status: 307, to: String(url).replace('http://site', '') }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) },
    '@supabase/ssr': { createServerClient: () => db },
    '@supabase/supabase-js': { createClient: () => db },
    resend: { Resend: class { emails = { send: async m => { sent.push(m); return {} } } } },
    stripe: { __esModule: true, default: class { accounts = { retrieve: async () => stripe } } },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    '@/lib/mail': mail,
    '@/lib/plan': { resolveWorkspacePlan: async () => 'pro' },
    '@/lib/admin-metrics': { listAllAuthUsers: async () => [] },
    '@/lib/admin-auth': { requireAdmin: async () => null },
  }, { console: { ...console, warn() {}, error() {} } })
  const url = (path, body) => ({ url: `http://site${path}`, nextUrl: new URL(`http://site${path}`), json: async () => body })
  return { mod, sent, get: (path, ctx) => mod.GET(url(path), ctx), del: (path, ctx) => mod.DELETE(url(path), ctx), post: body => mod.POST(url('/', body)) }
}

// ── Files ───────────────────────────────────────────────────────────────────

const { ownsMediaPath, mediaFolders } = loadTs(join(repoRoot, 'lib/media-paths.ts'))

test("a stored file is a person's own only inside their folders", () => {
  for (const p of ['ann-id/a.png', 'tiktok/ann-id/v.webm', 'create-exports/ann-id/x.webm', 'white-label/ann-id/logo.png']) assert.ok(ownsMediaPath('ann-id', p), p)
  for (const p of ['ben-id/a.png', 'tiktok/ben-id/v.webm', 'ann-id', 'ann-id/', 'ann-id-2/a.png', 'ann-id/../ben-id/a.png', 'tiktok/', '/ann-id/a.png', '', null, undefined, 7]) assert.ok(!ownsMediaPath('ann-id', p), String(p))
  assert.ok(!ownsMediaPath('', '/a.png'))
})

test('every uploader writes into one of those folders', () => {
  const uid = 'ann-id'
  const shapes = {
    'app/api/media/upload/route.ts': '${user.id}/', 'app/api/media/upload-url/route.ts': '${user.id}/', 'app/media/page.tsx': '${userId}/',
    'app/api/tiktok/upload-url/route.ts': 'tiktok/${user.id}/', 'app/create/CreatePageClient.tsx': 'create-exports/${user.id}/', 'app/api/white-label/logo-upload/route.ts': 'white-label/${user.id}/',
  }
  for (const [file, shape] of Object.entries(shapes)) {
    assert.ok(read(file).includes(`\`${shape}`), `${file} no longer writes to ${shape}`)
    assert.ok(ownsMediaPath(uid, shape.replace(/\$\{[^}]+\}/, uid) + 'f.png'))
  }
  assert.equal(mediaFolders(uid).length, 4)
})

test("deleting a library item never touches someone else's file", async () => {
  const files = { media: ['ann-id/a.png', 'ben-id/b.png'] }
  const db = fakeDb({ media_items: [{ id: 'm1', user_id: ANN.id, storage_path: 'ben-id/b.png' }, { id: 'm2', user_id: ANN.id, storage_path: 'ann-id/a.png' }] }, { files })
  const r = route('app/api/media/[id]/route.ts', { db, user: ANN })
  assert.equal((await r.del('/', { params: Promise.resolve({ id: 'm1' }) })).status, 200)
  assert.deepEqual(files.media, ['ann-id/a.png', 'ben-id/b.png'])
  await r.del('/', { params: Promise.resolve({ id: 'm2' }) })
  assert.deepEqual(files.media, ['ben-id/b.png'])
})

test('a TikTok video is refused, cancelled and cleaned up by whose file it is', async () => {
  const post = route('app/api/tiktok/post/route.ts', { db: fakeDb(), user: ANN })
  const refused = await post.post({ video_url: 'https://x', video_storage_path: 'tiktok/ben-id/v.webm' })
  assert.equal(refused.status, 400)

  const files = { media: ['tiktok/ben-id/v.webm'] }
  const db = fakeDb({ tiktok_posts: [{ id: 't1', user_id: ANN.id, status: 'scheduled', video_storage_path: 'tiktok/ben-id/v.webm' }], workspaces: [] }, { files })
  assert.equal((await route('app/api/tiktok/scheduled/[id]/route.ts', { db, user: ANN }).del('/', { params: Promise.resolve({ id: 't1' }) })).status, 200)
  assert.deepEqual(files.media, ['tiktok/ben-id/v.webm'])

  const { stagedFilesToClean } = loadTs(join(repoRoot, 'lib/tiktok-scheduled.ts'))
  const old = '2026-01-01T00:00:00Z', row = (user_id, video_storage_path) => ({ id: 'x', user_id, status: 'published', video_storage_path, video_url: null, scheduled_at: old, created_at: old })
  assert.equal(stagedFilesToClean([row('ann-id', 'tiktok/ann-id/v.webm'), row('ann-id', 'tiktok/ben-id/v.webm'), row('ann-id', null)]).length, 1)
  assert.match(read('lib/inngest.ts'), /select\('id, user_id, status, video_storage_path/, 'the cleanup reads whose video it is')
})

// ── Links our server fetches ────────────────────────────────────────────────

test('a post can attach public links only', () => {
  const { postMediaUrls } = loadWith('lib/publish/post-inputs.ts', { '@/lib/post-accounts': {}, '@/lib/publish': {} })
  const ok = ['https://a.supabase.co/x.png', 'http://example.com/a.mp4?v=1', 'https://example.com/my file.png']
  const bad = ['http://localhost:3000/a.png', 'http://127.0.0.1/a.png', 'http://169.254.169.254/latest/meta-data', 'http://10.0.0.4/a.png', 'http://192.168.1.1/a', 'http://[::1]/a.png', 'http://db.internal/a.png', 'https://user:pw@example.com/a.png', 'httpx://example.com', 'Photo by Someone on Pexels', 'file:///etc/passwd', '', null, 4]
  assert.deepEqual(postMediaUrls([...ok, ...bad]), ok)
  assert.deepEqual(postMediaUrls('https://example.com/a.png'), [])
})

// ── Workspaces and projects ─────────────────────────────────────────────────

const money = () => ({
  workspaces: [{ id: 'ws-ann', owner_id: ANN.id, is_personal: true }],
  team_members: [{ email: BEN.email, owner_id: ANN.id, status: 'active', role: 'admin' }],
  creator_monetization: [{ id: 'cm1', workspace_id: 'ws-ann', user_id: ANN.id, stripe_account_id: 'acct', stripe_onboarding_complete: true }],
  creator_paywalled_posts: [{ id: 'p1', workspace_id: 'ws-ann', content: 'paid words' }],
  creator_tips: [], creator_fan_subscriptions: [],
})

test('paid posts answer to the owner, not to a stranger or a teammate', async () => {
  const file = 'app/api/monetize/paywalled-posts/route.ts'
  const post = { workspace_id: 'ws-ann', title: 't', preview: 'p', content: 'c' }
  for (const user of [BEN, { id: 'cat', email: 'cat@example.com' }]) {
    const db = fakeDb(money()), r = route(file, { db, user })
    const list = await r.get('/?workspace_id=ws-ann')
    assert.equal(list.status, 403)
    assert.ok(!JSON.stringify(list.body).includes('paid words'))
    assert.equal((await r.post(post)).status, 403)
    assert.equal((await r.del('/?id=p1')).status, 403)
    assert.equal(db.tables.creator_paywalled_posts.length, 1)
  }
  const db = fakeDb(money()), r = route(file, { db, user: ANN })
  assert.equal((await r.get('/?workspace_id=ws-ann')).body.posts.length, 1)
  assert.equal((await r.post(post)).status, 200)
  assert.equal((await r.del('/?id=p1')).status, 200)
  assert.equal((await r.get('/?workspace_id=personal')).status, 403, 'the fallback id is nobody’s workspace')
})

test('every creator money route asks who owns the workspace before it reads or writes', () => {
  const dir = join(repoRoot, 'app/api/monetize')
  const files = readdirSync(dir, { recursive: true }).map(String).filter(f => f.endsWith('route.ts') && !f.startsWith('waitlist'))
  assert.ok(files.length >= 5, String(files))
  for (const f of files) {
    const src = readFileSync(join(dir, f), 'utf8')
    for (const handler of src.split(/export async function /).slice(1)) {
      const asks = handler.indexOf('ownsWorkspace('), touches = handler.search(/\.(insert|upsert|update|delete)\(|\.from\('creator_(monetization|tips|fan_subscriptions)'\)/)
      assert.ok(asks > 0, `${f}: ${handler.slice(0, 30)} never asks`)
      assert.ok(touches < 0 || asks < touches, `${f}: ${handler.slice(0, 30)} touches data before asking`)
    }
  }
})

test("SOMA's memory answers to the project's owner", async () => {
  const file = 'app/api/soma/projects/[id]/memory/route.ts', ctx = { params: Promise.resolve({ id: 'proj' }) }
  const make = () => fakeDb({ soma_projects: [{ id: 'proj', user_id: ANN.id }], soma_project_memory: [{ id: 'm', project_id: 'proj', notes: 'private' }] })
  const db = make(), ben = route(file, { db, user: BEN })
  assert.equal((await ben.get('/', ctx)).status, 404)
  assert.equal((await ben.del('/', ctx)).status, 404)
  assert.equal(db.tables.soma_project_memory.length, 1)
  const mine = make(), ann = route(file, { db: mine, user: ANN })
  assert.equal((await ann.get('/', ctx)).body.memory.notes, 'private')
  assert.equal((await ann.del('/', ctx)).status, 200)
  assert.equal(mine.tables.soma_project_memory.length, 0)
})

// ── Partners ────────────────────────────────────────────────────────────────

const partner = status => ({
  affiliate_profiles: [{ id: 'prof-ann', user_id: ANN.id, status, onboarding_completed: false, stripe_account_id: 'acct', full_name: 'Ann' }],
  affiliates: [], user_settings: [{ user_id: ANN.id, referral_code: 'ref_ann' }],
})

test('coming back from the payout form finishes your own onboarding, once', async () => {
  const file = 'app/api/partners/onboarding/stripe-return/route.ts', link = '/x?affiliate_id=prof-ann'
  const db = fakeDb(partner('pending'))
  assert.equal((await route(file, { db }).get(link)).to, '/login?redirect=/partners/onboarding')
  assert.equal((await route(file, { db, user: BEN }).get(link)).to, '/partners/onboarding')
  assert.equal(db.tables.affiliate_profiles[0].status, 'pending', 'nobody else can finish it')

  const r = route(file, { db, user: ANN, stripe: { details_submitted: true, charges_enabled: false, capabilities: { transfers: 'active' } } })
  assert.equal((await r.get(link)).to, '/partners/dashboard')
  assert.deepEqual([db.tables.affiliate_profiles[0].status, db.tables.affiliate_profiles[0].stripe_account_status], ['active', 'active'])
  assert.equal(db.tables.affiliates[0].status, 'active', 'the row commissions are paid into')
  await r.get(link)
  assert.equal(r.sent.length, 1, 'the welcome goes out once')
  assert.equal(db.tables.affiliates.length, 1)
})

test('a suspended or rejected partner stays that way', async () => {
  for (const status of ['suspended', 'rejected']) {
    const db = fakeDb(partner(status))
    assert.equal((await route('app/api/partners/onboarding/stripe-return/route.ts', { db, user: ANN }).get('/x')).to, '/partners')
    assert.equal((await route('app/api/partners/onboarding/route.ts', { db, user: ANN }).post({ step: 'complete' })).status, 403)
    assert.equal(db.tables.affiliate_profiles[0].status, status)
    assert.equal(db.tables.affiliates.length, 0)
  }
})

// ── Forms anyone can send ───────────────────────────────────────────────────

const { FORM_EMAILS_PER_DAY, FORM_ROWS_PER_DAY, typedEmail, typedUrl, typedLine } = loadTs(join(repoRoot, 'lib/open-forms.ts'))
const rowsToday = n => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, email: `p${i}@example.com`, created_at: new Date().toISOString() }))

test('an address gets the beta and guide emails once, and the day has a limit', async () => {
  for (const [file, table] of [['app/api/beta/join/route.ts', 'beta_testers'], ['app/api/gils-guide/subscribe/route.ts', 'gils_guide_subscribers']]) {
    const db = fakeDb({ [table]: [] }), r = route(file, { db })
    for (const email of ['New@Example.com', 'new@example.com ', 'new@example.com']) assert.equal((await r.post({ email })).status, 200)
    assert.equal(r.sent.length, 1, table)
    assert.equal(r.sent[0].to, 'new@example.com')
    assert.equal(db.tables[table].length, 1)
    for (const email of ['', 'no', 'a@b', 'x"@example.com', '<b>@example.com', 'a@example.com, b@example.com', null, {}]) assert.equal((await r.post({ email })).status, 400, String(email))

    const busy = route(file, { db: fakeDb({ [table]: rowsToday(FORM_EMAILS_PER_DAY) }) })
    assert.equal((await busy.post({ email: 'late@example.com' })).status, 200)
    assert.equal(busy.sent.length, 0)
    const full = route(file, { db: fakeDb({ [table]: rowsToday(FORM_ROWS_PER_DAY) }) })
    assert.equal((await full.post({ email: 'late@example.com' })).status, 429)
    const blind = route(file, { db: fakeDb({ [table]: [] }, { fail: { [`select ${table}`]: true } }) })
    assert.equal((await blind.post({ email: 'late@example.com' })).status, 200)
    assert.equal(blind.sent.length, 0, 'no count, no email')
  }
})

test('the beta email and page send people to the group before Google Play', () => {
  for (const f of ['app/api/beta/join/route.ts', 'app/beta/page.tsx']) {
    const src = read(f)
    assert.ok(src.lastIndexOf('ANDROID_TESTERS_GROUP') < src.lastIndexOf('PLAY_STORE_OPT_IN'), f)
  }
})

const NASTY = '<img src=x onerror=alert(1)>"\''
test('what a visitor types reaches our inbox as text', async () => {
  const forms = {
    'app/api/enterprise/inquiry/route.ts': { name: NASTY, email: 'a@example.com', company: NASTY, team_size: NASTY, message: NASTY },
    'app/api/listings/route.ts': { applicant_name: NASTY, applicant_email: 'a@example.com', name: NASTY, tagline: NASTY, description: NASTY, url: 'https://example.com/?q="><b>', category: NASTY, mission_statement: NASTY, why_apply: NASTY },
    'app/api/feedback/route.ts': { type: 'general', message: NASTY, email: 'a@example.com' },
  }
  for (const [file, body] of Object.entries(forms)) {
    const r = route(file, { db: fakeDb({ enterprise_inquiries: [], curated_listings: [], feedback: [] }) })
    assert.equal((await r.post(body)).status, 200, file)
    assert.equal(r.sent.length, 1, file)
    assert.ok(!r.sent[0].html.includes('<img src=x'), file)
    assert.ok(!r.sent[0].html.includes('"><b>'), file)
    assert.ok(r.sent[0].html.includes('&lt;img src=x'), file)
  }
  const listing = forms['app/api/listings/route.ts']
  for (const url of ['javascript:alert(1)', 'example.com', 'http://localhost/a']) {
    assert.equal((await route('app/api/listings/route.ts', { db: fakeDb({ curated_listings: [] }) }).post({ ...listing, url })).status, 400, url)
  }
  assert.equal(typedUrl('https://yourtool.com'), 'https://yourtool.com')
  assert.equal(typedLine('  a\n b  '), 'a b')
  assert.equal(typedEmail('First.Last+tag@Sub.Example.co'), 'first.last+tag@sub.example.co')
  assert.equal(typedEmail("Pat.O'Brien@example.com"), "pat.o'brien@example.com")
})

test('no other open route mails an address it was sent', () => {
  const open = []
  const walk = dir => { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name === 'route.ts') open.push(p) } }
  walk(join(repoRoot, 'app/api'))
  const known = ['beta/join', 'gils-guide/subscribe', 'enterprise/inquiry', 'listings', 'partners/invite-respond']
  const found = open.filter(p => {
    const src = readFileSync(p, 'utf8')
    return /emails\.send|sendMail|batch\.send/.test(src) && !/getSignedInUser|requireAdmin|CRON_SECRET|constructEvent|verifySignature|x-hub-signature|svix/.test(src)
  }).map(p => p.split(/api[\\/]/).pop().replace(/[\\/]route\.ts$/, '').replaceAll('\\', '/'))
  assert.deepEqual(found.sort(), known.sort(), 'a new open form goes through lib/open-forms.ts and into this list')
})

// ── Headers ─────────────────────────────────────────────────────────────────

test('every page says who may frame it and what it may ask for', async () => {
  const config = loadWith('next.config.ts', {}, { __dirname: repoRoot }).default
  const [rule] = await config.headers()
  const get = k => rule.headers.find(h => h.key === k)?.value
  assert.equal(rule.source, '/:path*')
  assert.equal(get('X-Content-Type-Options'), 'nosniff')
  assert.equal(get('Content-Security-Policy'), "frame-ancestors 'self'")
  assert.match(get('Permissions-Policy'), /microphone=\(self\)/, 'voice-overs record in the browser')
  assert.ok(read('lib/video/voice.ts').includes('getUserMedia({ audio'), 'only sound is recorded')
})
