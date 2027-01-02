#!/usr/bin/env node
/**
 * Instagram reminders (Jan 1, 2027): a post the person posts by hand. Nothing may
 * count, announce or show it as posted before they say so. Runs the real publish
 * route and job, and the real reminder route, against a made-up database.
 *
 *   node scripts/test-reminder.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

process.env.NEXT_PUBLIC_APP_URL = 'https://app.test'; process.env.CRON_SECRET = 'secret'; process.env.RESEND_API_KEY = 'x'; process.env.DISCORD_BOT_TOKEN = 'b'
const read = p => readFileSync(join(repoRoot, p), 'utf8'), R = 'instagram_reminder'
const ANN = { id: 'u', email: 'u@example.com' }, BEN = { id: 'ben', email: 'ben@example.com' }
const POST = { id: 'p1', user_id: 'u', content: 'Look at <this>', platforms: [R], destinations: {}, status: 'scheduled', scheduled_at: '2026-12-24T10:00:00.000Z', published_at: null, workspace_id: null, media_urls: ['https://x.test/a.jpg'], metadata: null, platform_post_ids: null, platform_errors: null, publish_claimed_at: null, is_recurring: false }
const reply = (b, s = 200) => new Response(JSON.stringify(b), { status: s })

function world({ post = {}, devices = [], pushFails = false, used = 0, fail } = {}) {
  const now = new Date().toISOString()
  const db = fakeDb({
    posts: [{ ...POST, ...post }], notifications: [], profiles: [{ id: 'admin', email: 'socialmatehq@gmail.com' }], user_settings: [{ user_id: 'u', notification_prefs: {} }],
    usage_events: used ? [{ id: 'q', user_id: 'admin', event_type: 'email_quota', metadata: { day: used, month: used }, created_at: now }] : [],
    push_subscriptions: devices.map(endpoint => ({ user_id: 'u', endpoint, p256dh: 'k', auth_key: 'a' })),
    connected_accounts: [{ id: 'a', user_id: 'u', platform: 'telegram', workspace_id: null, access_token: 'BOT' }], post_destinations: [{ id: 'd', user_id: 'u', platform: 'telegram', workspace_id: null, destination_id: '-1' }],
  }, { users: { u: ANN.email }, fail, unique: { posts: ['id'] } })
  const mails = [], pushes = [], events = [], telegram = []; let user = ANN
  const stubs = {
    'next/server': { NextResponse: { json: (b, i) => reply(b, i?.status) }, after: f => { f() } },
    inngest: { Inngest: class { createFunction(_c, _t, run) { return { run } } async send(e) { events.push(e) } } },
    resend: { Resend: class { emails = { send: async m => { mails.push(m); return {} } } } },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db }, '@/lib/webhooks': { dispatchWebhook: async () => {} }, '@/lib/workspace-activity': { logActivity: async () => {} },
    '@/lib/team-workspaces': { accountScopeFor: async (_d, _w, id) => ({ ownerId: id, accountWorkspaceId: null }), realWorkspaceId: v => v ?? null, canManagePost: async (_d, u, p) => u.id === p.user_id },
    '@/lib/push': { sendPushNotification: async () => {} }, '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) }, '@/lib/request-supabase': { supabaseForRequest: async () => ({ supabase: db, bearer: null }) },
    '@/lib/web-push-server': { vapidSender: () => async (t, body) => { if (pushFails) throw Object.assign(new Error('no'), { statusCode: 500 }); pushes.push(JSON.parse(body)) } },
  }
  const load = f => loadWith(f, stubs, { console: { ...console, log() {}, warn() {}, error() {} } })
  const req = (body, key) => ({ headers: { get: k => (k === 'x-internal-key' ? key : null) }, json: async () => body })
  const publish = () => load('app/api/posts/publish/route.ts').POST(req({ postId: 'p1' }, 'secret'))
  globalThis.fetch = async (u, init) => { if (String(u).includes('api.telegram.org')) { telegram.push(String(u)); return reply({ ok: true, result: { message_id: 7, chat: { id: -1 } } }) } return String(u).endsWith('/api/posts/publish') ? publish() : String(u).endsWith('/fail') ? (events.push('FAILED'), reply({})) : reply({}) }
  const job = () => load('lib/inngest.ts').publishScheduledPost.run({ event: { data: { postId: 'p1', scheduledAt: POST.scheduled_at } }, step: { sleepUntil: async () => {}, sleep: async () => {}, run: (_n, f) => f() } })
  const act = (id, body, who = ANN) => { user = who; return load('app/api/reminders/[id]/route.ts').POST(req(body), { params: Promise.resolve({ id }) }) }
  const list = async (who = ANN) => { user = who; return (await (await load('app/api/reminders/route.ts').GET(req())).json()).posts }
  return { db, mails, pushes, events, telegram, publish, job, act, list, rows: () => db.tables.posts, notes: () => db.tables.notifications.map(n => n.type) }
}

test('when it is due it is handed over, and nobody is told it was posted', async () => {
  const w = world({ devices: ['e1'] })
  await w.job()
  const [p] = w.rows()
  assert.deepEqual([p.status, p.published_at, p.publish_claimed_at], ['draft', null, null]); assert.ok(p.metadata.reminder.at)
  assert.deepEqual(w.notes(), ['reminder']); assert.equal(w.mails.length, 0, 'the phone took it, so no email')
  assert.deepEqual([w.pushes.length, w.pushes[0].url], [1, '/remind/p1']); assert.ok(!w.events.includes('FAILED'))
  await w.job(); assert.equal(w.pushes.length, 1, 'a second run does nothing')
  assert.deepEqual((await w.list()).map(x => x.id), ['p1'])
})

test('with no phone, or one that refuses, it is an email, and not when the day is nearly used up', async () => {
  for (const o of [{}, { devices: ['e1'], pushFails: true }]) { const w = world(o); await w.publish(); assert.equal(w.mails.length, 1); assert.match(w.mails[0].html, /app\.test\/remind\/p1/); assert.match(w.mails[0].html, /&lt;this&gt;/) }
  const full = world({ used: 85 }); await full.publish(); assert.equal(full.mails.length, 0); assert.deepEqual(full.notes(), ['reminder'], 'the app still says it')
})

test('with other platforms, those go out and the reminder is a post of its own, once', async () => {
  const w = world({ post: { platforms: ['telegram', R] } })
  assert.equal((await w.publish()).status, 200)
  assert.equal(w.telegram.length, 1)
  const [sent, mine] = w.rows()
  assert.deepEqual([sent.status, sent.platforms, mine.status, mine.platforms, mine.media_urls], ['published', ['telegram'], 'draft', [R], POST.media_urls])
  assert.equal(w.rows().length, 2)
  // Cut off after the reminder was made: the next run must not make or send another.
  const cut = world({ post: { platforms: ['telegram', R] } }); await cut.publish()
  Object.assign(cut.rows()[0], { status: 'scheduled', platforms: ['telegram', R], platform_post_ids: null, published_at: null, publish_claimed_at: null })
  await cut.publish(); assert.equal(cut.rows().length, 2); assert.equal(cut.notes().filter(t => t === 'reminder').length, 1)
})

test('a repeating one comes round again, to everywhere it was meant for', async () => {
  const again = { is_recurring: true, recurrence_rule: 'weekly', scheduled_at: new Date(Date.now() - 1000).toISOString() }
  for (const platforms of [[R], ['telegram', R]]) {
    const w = world({ post: { ...again, platforms } }); await w.publish()
    const next = w.rows().filter(p => p.status === 'scheduled'); assert.equal(next.length, 1); assert.deepEqual(next[0].platforms, platforms); assert.equal(next[0].metadata?.reminder, undefined)
  }
})

test('if it cannot be saved it stays scheduled, and is not called failed', async () => {
  const fail = {}, w = world({ fail }), real = w.db.from; let n = 0
  w.db.from = t => { const q = real(t); if (t !== 'posts') return q; const up = q.update; q.update = r => { if (r.status === 'draft' && n++ === 0) fail['update posts'] = true; else delete fail['update posts']; return up(r) }; return q }
  const res = await w.publish(); assert.equal(res.status, 500); assert.equal((await res.json()).publishedOk, true)
  assert.equal(w.rows()[0].status, 'scheduled'); assert.deepEqual(w.notes(), [])
  await w.publish(); assert.equal(w.rows()[0].status, 'draft')
})

test('posted, later and skip do what they say, once, and only for whose post it is', async () => {
  const ready = { status: 'draft', metadata: { reminder: { at: 'x' }, accounts: 1 } }
  let w = world({ post: ready })
  assert.equal((await w.act('p1', { action: 'posted' }, BEN)).status, 404)
  assert.equal((await w.act('p1', { action: 'posted' })).status, 200)
  assert.equal(w.rows()[0].status, 'published'); assert.ok(w.rows()[0].published_at); assert.deepEqual(await w.list(), [])
  assert.equal((await w.act('p1', { action: 'posted' })).status, 409)
  w = world({ post: ready }); const at = new Date(Date.now() + 3_600_000).toISOString()
  for (const bad of [undefined, 'x', '2020-01-01T00:00:00Z', '2099-01-01T00:00:00Z']) assert.equal((await w.act('p1', { action: 'later', at: bad })).status, 400)
  assert.equal((await w.act('p1', { action: 'later', at })).status, 200)
  assert.deepEqual([w.rows()[0].status, w.rows()[0].scheduled_at, w.rows()[0].metadata], ['scheduled', at, { accounts: 1 }]); assert.equal(w.events.at(-1).data.scheduledAt, at)
  w = world({ post: ready }); await w.act('p1', { action: 'stop' }); assert.deepEqual([w.rows()[0].status, w.rows()[0].metadata], ['draft', { accounts: 1 }]); assert.deepEqual(await w.list(), [])
  assert.equal((await world({ post: { status: 'draft' } }).act('p1', { action: 'posted' })).status, 409, 'an ordinary draft is not one')
})

test('it needs no account, needs a picture, and every page says it does not post by itself', () => {
  const { missingConnections, platformDisplayName } = loadTs(join(repoRoot, 'lib/connected-platforms.ts')), { textTooLongMessage } = loadTs(join(repoRoot, 'lib/post-length.ts'))
  assert.deepEqual(missingConnections([R, 'bluesky'], []), ['bluesky']); assert.equal(platformDisplayName(R), 'Instagram reminder')
  assert.match(textTooLongMessage('x'.repeat(2201), [R]), /Instagram takes 2,200/)
  const create = read('app/api/posts/create/route.ts')
  assert.ok(create.indexOf('REMINDER_NEEDS_MEDIA }') < create.indexOf('resolveWorkspaceAccess(')); assert.match(create, /access\.ownerId, rest, content/)
  assert.match(read('components/ReminderNote.tsx'), /It doesn&apos;t post by itself/); assert.match(read('lib/site-facts.ts'), /does not post to Instagram for you yet/)
})
