#!/usr/bin/env node
/**
 * What a person is told about a scheduled post, and what is sent when a platform
 * is slow, down or says no (Dec 24, 2026).
 *
 * Runs the real job, route, publisher and senders against a made-up database and
 * made-up platforms. The bug that started it: a post every platform had refused
 * was announced as "Post published successfully".
 *
 *   node scripts/test-publish-outcome.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadWith, repoRoot } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

process.env.NEXT_PUBLIC_APP_URL = 'https://app.test'
process.env.CRON_SECRET = 'secret'
process.env.RESEND_API_KEY = 'x'
process.env.DISCORD_BOT_TOKEN = 'bot-token'

const realFetch = globalThis.fetch
test.afterEach(() => { globalThis.fetch = realFetch })
const quiet = { console: { ...console, log() {}, warn() {}, error() {} } }

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status })
/** A platform that never answers: only a time limit ends the call. */
const silence = init => new Promise((_, no) => init.signal.addEventListener('abort', () => no(init.signal.reason)))
const dropped = code => Object.assign(new TypeError('fetch failed'), { cause: { code } })

const PAST = '2026-12-24T10:00:00.000Z'
const POST = {
  id: 'p1', user_id: 'u', content: 'Hello <b>there</b>', platforms: ['telegram'], destinations: {}, status: 'scheduled',
  scheduled_at: PAST, published_at: null, workspace_id: null, media_urls: null, metadata: null, platform_post_ids: null,
  platform_errors: null, publish_claimed_at: null, is_recurring: false,
}

/** Runs `work` up to its first wait with this key on the server, as another deployment would have. */
function withKey(key, work) {
  const { CRON_SECRET } = process.env
  if (key === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = key
  try { return work() } finally { if (CRON_SECRET === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = CRON_SECRET }
}

/**
 * One account's world: its rows, what the platforms answer, and what came of it.
 * `server` is the key the two routes hold, when it isn't the one their callers have.
 */
function world({ post = {}, prefs = {}, platforms = {}, fail, refuseKey = false, events: used = [], email = 'u@example.com', ...more } = {}) {
  const db = fakeDb({
    posts: [{ ...POST, ...post }],
    notifications: [],
    usage_events: used,
    profiles: [{ id: 'admin', email: 'socialmatehq@gmail.com' }],
    user_settings: [{ user_id: 'u', notification_prefs: prefs }],
    connected_accounts: [
      { id: 'a1', user_id: 'u', platform: 'telegram', workspace_id: null, access_token: 'BOT' },
      { id: 'a2', user_id: 'u', platform: 'bluesky', workspace_id: null, access_token: 't', refresh_token: 'r', platform_user_id: 'did:me' },
      { id: 'a3', user_id: 'u', platform: 'linkedin', workspace_id: null, access_token: 't', platform_user_id: 'me' },
      { id: 'a4', user_id: 'u', platform: 'mastodon', workspace_id: null, access_token: 't', platform_user_id: '1@masto.test' },
      { id: 'a5', user_id: 'u', platform: 'twitter', workspace_id: null, access_token: 't', refresh_token: null, expires_at: null, scope: 'media.write' },
    ],
    post_destinations: [
      { id: 'd1', user_id: 'u', platform: 'telegram', workspace_id: null, destination_id: '-100' },
      { id: 'd2', user_id: 'u', platform: 'discord', workspace_id: null, destination_id: '123456789012345678' },
    ],
  }, { users: { u: email }, fail })

  const mails = [], events = [], hooks = [], calls = []
  const stubs = {
    'next/server': {
      NextResponse: { json: (body, init) => reply(body, init?.status) },
      after: work => { work() },
    },
    inngest: { Inngest: class { createFunction(_config, _trigger, run) { return { run } } async send(e) { events.push(e) } } },
    resend: { Resend: class { emails = { send: async m => { mails.push(m); return {} } } } },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
    '@/lib/webhooks': { dispatchWebhook: async (...a) => { hooks.push(a) } },
    '@/lib/workspace-activity': { logActivity: async () => {} },
    '@/lib/team-workspaces': { accountScopeFor: async (_db, _ws, id) => ({ ownerId: id, accountWorkspaceId: null }), realWorkspaceId: v => v ?? null },
    '@/lib/x-booster': { takeBoosterPost: async () => true, giveBoosterPostBack: async () => {} },
    '@/lib/push': { sendPushNotification: async () => {} },
    // For the admin's rescue button.
    'next/headers': { cookies: async () => ({ getAll: () => [] }) },
    '@supabase/ssr': { createServerClient: () => db },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user: { email: 'socialmatehq@gmail.com' } } }) },
  }
  const load = file => loadWith(file, stubs, quiet)
  const atRoute = work => ('server' in more ? withKey(more.server, work) : work())
  const route = load('app/api/posts/publish/route.ts')
  const failRoute = load('app/api/posts/fail/route.ts')

  globalThis.fetch = async (url, init = {}) => {
    url = String(url)
    const request = { json: async () => JSON.parse(init.body), headers: { get: k => init.headers?.[k] ?? null } }
    if (url === 'https://app.test/api/posts/publish') return refuseKey ? reply({ error: 'Unauthorized' }, 401) : atRoute(() => route.POST(request))
    if (url === 'https://app.test/api/posts/fail') return atRoute(() => failRoute.POST(request))
    calls.push({ url, body: init.body, method: init.method ?? 'GET' })
    for (const [part, answer] of Object.entries(platforms)) if (url.includes(part)) return answer(init, url)
    throw new Error(`nothing answers ${url}`)
  }

  return {
    db, mails, events, hooks, calls, load,
    post: () => db.tables.posts[0],
    notices: () => db.tables.notifications,
    publish: (key = 'secret') => route.POST({ headers: { get: k => (k === 'x-internal-key' ? key : null) }, json: async () => ({ postId: 'p1' }) }),
    send: async e => { events.push(e) },
    backup: (auth = 'Bearer secret') => load('app/api/cron/publish-scheduled/route.ts').GET({ headers: { get: k => (k === 'authorization' ? auth : null) } }),
    /** The scheduled job, start to end, as Inngest runs it. `meanwhile` happens while it waits. */
    runJob: (meanwhile = () => {}) => load('lib/inngest.ts').publishScheduledPost.run({
      event: { data: { postId: 'p1', scheduledAt: PAST } },
      step: { sleepUntil: async () => {}, sleep: async () => { meanwhile(db.tables.posts[0]) }, run: async (_name, work) => work() },
    }),
  }
}
const chatNotFound = () => reply({ ok: false, description: 'Bad Request: chat not found' }, 400)
const telegramOk = () => reply({ ok: true, result: { message_id: 7 } })
const discordOk = () => reply({ id: 'm9' })

// ── What the person is told ──────────────────────────────────────────────────

test('a post every platform refused is never announced as published', async () => {
  const w = world({ platforms: { 'api.telegram.org': chatNotFound } })
  const result = await w.runJob()
  assert.equal(result.skipped, true, 'the job adds nothing of its own')
  assert.equal(w.post().status, 'failed')
  assert.equal(w.post().published_at, null)
  assert.match(w.post().platform_errors.telegram, /Chat not found/)
  assert.deepEqual(w.notices().map(n => n.type), ['post_failed'], 'one notice, and it says it failed')
  assert.match(w.notices()[0].message, /^Telegram: Chat not found/)
  assert.equal(w.notices()[0].data.href, '/queue')
  assert.equal(w.mails.length, 1)
  assert.equal(w.mails[0].subject, 'Your scheduled post did not go out')
  assert.match(w.mails[0].html, /Telegram: Chat not found/)
  assert.match(w.mails[0].html, /Hello &lt;b&gt;there&lt;\/b&gt;/, 'their words are shown, not run as HTML')
  assert.equal(w.hooks[0][1], 'post.failed')
})

test('a post that went out everywhere says so once', async () => {
  const w = world({ platforms: { 'api.telegram.org': telegramOk } })
  await w.runJob()
  assert.equal(w.post().status, 'published')
  assert.deepEqual(w.post().platform_post_ids, { telegram: '7' })
  assert.equal(w.post().platform_errors, null)
  assert.equal(w.post().publish_claimed_at, null, 'let go, so that nothing finds it busy')
  assert.deepEqual(w.notices().map(n => n.type), ['post_published'])
  assert.deepEqual(w.mails.map(m => m.subject), ['Your post is live ✓'])
})

test('only a first post is emailed; later ones are told in the app', async () => {
  const again = world({ platforms: { 'api.telegram.org': telegramOk } })
  again.db.tables.posts.push({ ...POST, id: 'p0', status: 'published', published_at: PAST })
  await again.runJob()
  assert.equal(again.post().status, 'published')
  assert.equal(again.mails.length, 0)
  assert.equal(again.notices().length, 1)
  const drafts = world({ platforms: { 'api.telegram.org': telegramOk } })
  drafts.db.tables.posts.push({ ...POST, id: 'p0', status: 'failed' }, { ...POST, id: 'p00', status: 'published', user_id: 'someone-else' })
  await drafts.runJob()
  assert.equal(drafts.mails.length, 1, 'one that failed, or someone else\'s, is not an earlier post')
})

test('a post one platform refused names that one, and is not called published everywhere', async () => {
  const w = world({ post: { platforms: ['discord', 'telegram'] }, platforms: { 'api.telegram.org': chatNotFound, 'discord.com': discordOk } })
  await w.runJob()
  assert.equal(w.post().status, 'partial')
  assert.deepEqual(w.post().platform_post_ids, { discord: 'm9' })
  assert.deepEqual(w.notices().map(n => n.title), ['Your post went out to Discord, but not to Telegram'])
  assert.deepEqual(w.mails.map(m => m.subject), ['Your post went out to Discord, but not to Telegram'])
  assert.match(w.mails[0].html, /Chat not found/)
})

test('a repeating post one platform refused still gets its next turn', async () => {
  const w = world({
    post: { platforms: ['discord', 'telegram'], is_recurring: true, recurrence_rule: 'weekly' },
    platforms: { 'api.telegram.org': chatNotFound, 'discord.com': discordOk },
  })
  await w.runJob()
  const next = w.db.tables.posts[1]
  assert.equal(next?.status, 'scheduled')
  assert.equal((new Date(next.scheduled_at) - new Date(PAST)) % (7 * 86_400_000), 0, 'a whole number of weeks on')
  assert.deepEqual(w.notices().map(n => n.title), ['Your post went out to Discord, but not to Telegram'], 'one notice, and it is true')
})

test('emails follow the settings, and a failed read of them sends none', async () => {
  for (const [prefs, status, count] of [
    [{ post_failed: false }, chatNotFound, 0], [{ post_published: false }, chatNotFound, 1],
    [{ post_published: false }, telegramOk, 0], [{ post_failed: false }, telegramOk, 1],
  ]) {
    const w = world({ prefs, platforms: { 'api.telegram.org': status } })
    await w.publish()
    assert.equal(w.mails.length, count, JSON.stringify(prefs))
  }
  const partly = platforms => ({ post: { platforms: ['discord', 'telegram'] }, platforms: { 'api.telegram.org': chatNotFound, 'discord.com': discordOk }, ...platforms })
  const some = world(partly({ prefs: { post_published: false } }))
  await some.publish()
  assert.equal(some.mails.length, 1, 'part of it failed, and they asked to hear about that')
  const none = world(partly({ prefs: { post_published: false, post_failed: false } }))
  await none.publish()
  assert.equal(none.mails.length, 0)
  const blind = world({ platforms: { 'api.telegram.org': chatNotFound }, fail: { 'select user_settings': true } })
  await blind.publish()
  assert.equal(blind.mails.length, 0)
  assert.equal(blind.notices().length, 1, 'the notice in the app is there either way')
})

test('good news stops being emailed when the day\u2019s emails run low, and never goes to our own accounts', async () => {
  const lowOnEmail = { events: [{ user_id: 'admin', event_type: 'email_quota', metadata: { day: 85, month: 900 }, created_at: new Date().toISOString() }] }
  for (const [more, status, count] of [[lowOnEmail, telegramOk, 0], [lowOnEmail, chatNotFound, 1], [{ email: 'socialmatehq@gmail.com' }, telegramOk, 0], [{ email: 'socialmatehq@gmail.com' }, chatNotFound, 1]]) {
    const w = world({ ...more, platforms: { 'api.telegram.org': status } })
    await w.publish()
    assert.equal(w.mails.length, count, JSON.stringify([more, status === telegramOk ? 'sent' : 'refused']))
    assert.equal(w.post().status, status === telegramOk ? 'published' : 'failed')
  }
})

test('a busy platform puts the post back in line, and says nothing yet', async () => {
  const w = world({ platforms: { 'api.telegram.org': () => reply({ description: 'Too Many Requests: retry later' }, 429) } })
  const result = await w.runJob()
  assert.equal(result.requeued, true)
  assert.equal(w.post().status, 'scheduled')
  assert.ok(w.post().scheduled_at > PAST)
  assert.equal(w.notices().length + w.mails.length, 0)
  assert.deepEqual(w.events.map(e => e.name), ['post/scheduled'])
})

test('part busy: the rest goes out, and the busy one is tried again by itself', async () => {
  const w = world({
    post: { platforms: ['discord', 'telegram'] },
    platforms: { 'api.telegram.org': () => reply({ description: 'Too Many Requests' }, 429), 'discord.com': discordOk },
  })
  await w.publish()
  assert.deepEqual(w.events, [{ name: 'post/retry-failed', data: { postId: 'p1', attempt: 1 } }])
  assert.match(w.notices()[0].message, /SocialMate will try again in a few minutes\.$/)
})

test('the first-post credits are not granted again by a post that failed or went out partly', async () => {
  const before = { id: 'p0', user_id: 'u', status: 'published' }
  const w = world({ post: { platforms: ['discord', 'telegram'] }, platforms: { 'api.telegram.org': chatNotFound, 'discord.com': discordOk } })
  w.db.tables.posts.push(before)
  w.db.tables.user_settings[0].earned_credits = 10
  await w.publish()
  assert.equal(w.db.tables.user_settings[0].earned_credits, 10)
})

// ── Slow and silent platforms ────────────────────────────────────────────────

const http = loadWith('lib/publish/http.ts', {}, quiet)
const { isRetryablePublishError } = loadWith('lib/publish/retry.ts')

test('a step that gets no answer can be tried again; the post itself cannot', async () => {
  globalThis.fetch = async (_url, init) => silence(init)
  const step = await http.call('Bluesky', 'https://x', {}, 20).catch(e => e)
  assert.match(step.message, /Bluesky took too long to answer, so this was not sent/)
  assert.equal(step.name, 'RetryablePublishError')
  const post = await http.send('Bluesky', 'https://x', {}, 20).catch(e => e)
  assert.equal(post.name, 'UnconfirmedPublishError')
  assert.match(post.message, /Look at your Bluesky page first/)
  assert.equal(isRetryablePublishError(new Error(post.message)), false, 'nor by its words')
})

test('a connection that was never made is safe to try again; one that dropped is not', async () => {
  globalThis.fetch = async () => { throw dropped('ECONNREFUSED') }
  assert.equal((await http.send('X', 'https://x').catch(e => e)).name, 'RetryablePublishError')
  globalThis.fetch = async () => { throw dropped('UND_ERR_SOCKET') }
  assert.equal((await http.send('X', 'https://x').catch(e => e)).name, 'UnconfirmedPublishError')
  globalThis.fetch = async () => reply({}, 504)
  assert.equal((await http.send('X', 'https://x').catch(e => e)).name, 'UnconfirmedPublishError')
  globalThis.fetch = async () => reply({ error: 'busy' }, 503)
  assert.equal((await http.send('X', 'https://x')).status, 503, 'a real answer is the sender\'s to read')
})

test('a platform out of time is not sent to afterwards', async () => {
  let posted = 0
  globalThis.fetch = async () => { posted++; return reply({}) }
  let later
  const err = await http.withinLimit('X', async () => {
    await new Promise(r => setTimeout(r, 40))
    later = http.send('X', 'https://x').catch(e => e)
    return later
  }, 10).catch(e => e)
  assert.equal(err.name, 'RetryablePublishError')
  await new Promise(r => setTimeout(r, 50))
  assert.equal((await later).name, 'RetryablePublishError')
  assert.equal(posted, 0)
})

test('out of time with the post on its way: the person is asked to look', async () => {
  globalThis.fetch = async () => { await new Promise(r => setTimeout(r, 60)); return reply({}) }
  const err = await http.withinLimit('X', () => http.send('X', 'https://x'), 15).catch(e => e)
  assert.equal(err.name, 'UnconfirmedPublishError')
  await new Promise(r => setTimeout(r, 60))
})

test('one platform hanging does not keep the others from going out, or their ids from being saved', async () => {
  let answer
  const slow = () => new Promise(r => { answer = () => r(telegramOk()) })
  const w = world({ post: { platforms: ['telegram', 'discord'] }, platforms: { 'api.telegram.org': slow, 'discord.com': discordOk } })
  const { publishToAll } = w.load('lib/publish/index.ts')
  const { sentIdSaver } = w.load('lib/publish/sent-ids.ts')
  const saver = sentIdSaver(w.db, 'p1')
  const sending = publishToAll('u', ['telegram', 'discord'], 'hi', {}, null, {}, [], { onSent: saver.save })
  await new Promise(r => setTimeout(r, 60))
  assert.deepEqual(w.post().platform_post_ids, { discord: 'm9' }, 'saved while Telegram is still silent')
  answer()
  await sending
  assert.deepEqual(w.post().platform_post_ids, { discord: 'm9', telegram: '7' })
})

test('ids that land together, or whose write failed, are all on the post in the end', async () => {
  const fail = { 'update posts': true }
  const w = world({ fail })
  const { sentIdSaver } = w.load('lib/publish/sent-ids.ts')
  const saver = sentIdSaver(w.db, 'p1', { mastodon: '1' })
  await Promise.all([saver.save('discord', '2'), saver.save('telegram', '3')])
  assert.equal(w.post().platform_post_ids, null)
  delete fail['update posts']
  await saver.finish()
  assert.deepEqual(w.post().platform_post_ids, { mastodon: '1', discord: '2', telegram: '3' })
  const writes = w.db.log.length
  await saver.finish()
  assert.equal(w.db.log.length, writes, 'nothing to write twice')
})

// ── Retry ────────────────────────────────────────────────────────────────────

const failedPost = { status: 'failed', platform_errors: { telegram: 'Telegram: Chat not found.' } }

test('two retries at once send once', async () => {
  let sends = 0
  const w = world({ post: failedPost, platforms: { 'api.telegram.org': async () => { sends++; await new Promise(r => setTimeout(r, 20)); return telegramOk() } } })
  const { retryFailedPlatforms } = w.load('lib/publish/retry-failed.ts')
  const both = await Promise.all([retryFailedPlatforms(w.db, 'p1'), retryFailedPlatforms(w.db, 'p1')])
  assert.equal(sends, 1)
  assert.deepEqual(both.map(r => r.ok ? r.status : r.reason).sort(), ['busy', 'published'])
  assert.equal(w.post().platform_errors, null)
  assert.equal(w.post().publish_claimed_at, null)
  assert.ok(w.post().published_at)
  assert.deepEqual(w.db.tables.usage_events.map(e => e.event ?? e.event_type ?? e.name ?? e.kind).length, 1, 'counted as published, once')
})

test('a post a platform confirmed late is put right, not sent again', async () => {
  const w = world({ post: { ...failedPost, platform_post_ids: { telegram: '7' } } })
  const { retryFailedPlatforms } = w.load('lib/publish/retry-failed.ts')
  const r = await retryFailedPlatforms(w.db, 'p1')
  assert.equal(r.status, 'published')
  assert.equal(w.calls.length, 0)
  assert.equal(w.post().status, 'published')
})

test('a scheduled post, a published one and a missing one are not for Retry', async () => {
  for (const [status, reason] of [['scheduled', 'nothing_to_retry'], ['published', 'nothing_to_retry'], [null, 'not_found']]) {
    const w = world({ post: { status } })
    if (!status) w.db.tables.posts.length = 0
    const { retryFailedPlatforms } = w.load('lib/publish/retry-failed.ts')
    assert.equal((await retryFailedPlatforms(w.db, 'p1')).reason, reason)
    assert.equal(w.calls.length, 0)
  }
})

// ── A publish that never answered ────────────────────────────────────────────

test('a post that reached a platform before its publish died is recorded as sent', async () => {
  const w = world({ post: { platforms: ['discord', 'telegram'], platform_post_ids: { discord: 'm9' } } })
  const { failPost } = w.load('lib/publish/outcome.ts')
  assert.equal(await failPost(w.db, 'p1', w.send), 'partial')
  assert.equal(w.post().status, 'partial')
  assert.equal(w.mails.length, 0)
})

test('one that reached none fails with a reason and one notice, once', async () => {
  const w = world()
  const { failPost } = w.load('lib/publish/outcome.ts')
  assert.equal(await failPost(w.db, 'p1', w.send), 'failed')
  assert.equal(await failPost(w.db, 'p1', w.send), 'left')
  assert.equal(w.notices().length, 1)
  assert.match(w.notices()[0].message, /Look at your pages first/)
  assert.equal(w.mails.length, 1)
})

test('the fail route needs the key, and tells the author once', async () => {
  const w = world()
  const { POST: failIt } = w.load('app/api/posts/fail/route.ts')
  const ask = key => failIt({ headers: { get: () => key }, json: async () => ({ postId: 'p1' }) })
  assert.equal((await ask(null)).status, 401)
  assert.equal((await ask('wrong')).status, 401)
  assert.equal(w.post().status, 'scheduled')
  assert.equal((await ask('secret')).status, 200)
  assert.equal(w.post().status, 'failed')
  await ask('secret')
  assert.equal(w.notices().length, 1)
  assert.equal(w.mails.length, 1)
})

test('the backstop counts what really happened', async () => {
  for (const [answer, expected] of [
    [telegramOk, { published: 1, failed: 0, retrying: 0 }],
    [chatNotFound, { published: 0, failed: 1, retrying: 0 }],
    [() => reply({ description: 'Too Many Requests' }, 429), { published: 0, failed: 0, retrying: 1 }],
  ]) {
    const w = world({ platforms: { 'api.telegram.org': answer } })
    const { GET } = w.load('app/api/cron/publish-scheduled/route.ts')
    const { published, failed, retrying } = await (await GET({ headers: { get: () => 'Bearer secret' } })).json()
    assert.deepEqual({ published, failed, retrying }, expected)
  }
})

// ── A server that dies with a post on its way (Dec 25, 2026) ─────────────────
//
// A whole copy of the app, killed while Bluesky was taking a post, sent it a
// second time from the backup sweep: nothing said the first had been on its way.

const { notConfirmed } = loadWith('lib/publish/retry.ts')
const ago = minutes => new Date(Date.now() - minutes * 60_000).toISOString()
/** What a run leaves behind when it dies this many minutes ago, having started on these platforms. */
const died = (minutes, ...startedOn) => ({
  publish_claimed_at: ago(minutes),
  platform_errors: startedOn.length ? Object.fromEntries(startedOn.map(p => [p, notConfirmed(p === 'telegram' ? 'Telegram' : 'Discord')])) : null,
})

test('before a post leaves, it says where it is going; the answer takes that back', async () => {
  let said
  const w = world({ platforms: { 'api.telegram.org': () => { said = { ...w.post().platform_errors }; return telegramOk() } } })
  await w.publish()
  assert.deepEqual(said, { telegram: notConfirmed('Telegram') })
  assert.equal(w.post().status, 'published')
  assert.equal(w.post().platform_errors, null)
  assert.equal(w.post().publish_claimed_at, null)
})

test('a note that cannot be written never holds a post back', async () => {
  const w = world({ platforms: { 'api.telegram.org': telegramOk } })
  const from = w.db.from
  w.db.from = table => { const q = from(table), { update } = q; q.update = row => { if (row.platform_errors?.telegram) throw new Error('database is away'); return update(row) }; return q }
  await w.publish()
  assert.equal(w.calls.length, 1)
  assert.equal(w.post().status, 'published')
})

test('a post that died on its way is not sent again: its author is asked to look', async () => {
  for (const by of ['job', 'backup']) {
    const w = world({ post: died(4, 'telegram'), platforms: { 'api.telegram.org': telegramOk } })
    if (by === 'job') await w.runJob()
    else assert.equal((await (await w.backup()).json()).failed, 1)
    assert.equal(w.calls.length, 0, by)
    assert.equal(w.post().status, 'failed')
    assert.equal(w.post().publish_claimed_at, null)
    assert.match(w.notices()[0].message, /Look at your Telegram page first/)
    assert.equal(w.mails.length, 1)
  }
})

test('one platform had it, one was on its way, one had not begun: only the last is sent', async () => {
  const w = world({ post: { platforms: ['telegram', 'discord'], ...died(4, 'telegram') }, platforms: { 'discord.com': discordOk } })
  await w.publish()
  assert.equal(w.post().status, 'partial')
  assert.deepEqual(w.post().platform_post_ids, { discord: 'm9' })
  assert.deepEqual(w.post().platform_errors, { telegram: notConfirmed('Telegram') })
  assert.equal(w.events.filter(e => e.name === 'post/retry-failed').length, 0, 'and nothing tries Telegram again by itself')
  const had = world({ post: { platforms: ['telegram', 'discord'], ...died(4, 'telegram'), platform_post_ids: { discord: 'm9' } } })
  await had.publish()
  assert.equal(had.calls.length, 0)
  assert.equal(had.post().status, 'partial')
  assert.deepEqual(had.post().platform_errors, { telegram: notConfirmed('Telegram') })
})

test('a run that died before anything left: the job sends the post minutes later, not hours', async () => {
  const w = world({ post: died(0), platforms: { 'api.telegram.org': telegramOk } })
  await w.runJob(post => { assert.equal(w.calls.length, 0); post.publish_claimed_at = ago(4) })
  assert.equal(w.calls.filter(c => c.url.includes('telegram')).length, 1)
  assert.equal(w.post().status, 'published')
})

test('a run that is still going is left alone, and so is the post it finished', async () => {
  const w = world({ post: died(0, 'telegram'), platforms: { 'api.telegram.org': telegramOk } })
  const result = await w.runJob(post => { Object.assign(post, { status: 'published', platform_post_ids: { telegram: '7' }, platform_errors: null, publish_claimed_at: null }) })
  assert.equal(result.skipped, true)
  assert.equal(w.calls.length + w.notices().length, 0)
  const slow = world({ post: died(1, 'telegram') })
  assert.equal((await (await slow.publish()).json()).status, 'sending')
  assert.equal(slow.post().status, 'scheduled')
})

test('put back in line for a busy platform, a post still goes out on its next turn', async () => {
  const w = world({ post: { ...died(11), platform_errors: { telegram: 'Telegram: Too Many Requests' }, metadata: { publish_attempts: 1 } }, platforms: { 'api.telegram.org': telegramOk } })
  await w.publish()
  assert.equal(w.calls.length, 1)
  assert.equal(w.post().status, 'published')
})

test('after a retry that died, only a person sends it there again', async () => {
  const left = { status: 'partial', platforms: ['telegram', 'discord'], platform_post_ids: { discord: 'm9' }, ...died(4, 'telegram') }
  for (const [person, sends, status] of [[undefined, 0, 'partial'], ['u', 1, 'published']]) {
    const w = world({ post: left, platforms: { 'api.telegram.org': telegramOk } })
    const r = await w.load('lib/publish/retry-failed.ts').retryFailedPlatforms(w.db, 'p1', person)
    assert.equal(w.calls.length, sends)
    assert.equal(r.status, status)
    assert.equal(r.allRetryable, false)
    assert.deepEqual(w.post().platform_errors, sends ? null : { telegram: notConfirmed('Telegram') })
  }
})

/** The scheduled TikTok job, start to end. `lost`: the server dies in the send, so Inngest never hears of it and runs it again. */
function tiktokWorld(more = {}) {
  const w = world({ platforms: { 'open.tiktokapis.com': () => reply({ data: { publish_id: 'v1' }, error: { code: 'ok' } }) }, ...more })
  w.db.tables.connected_accounts.push({ id: 'a6', user_id: 'u', platform: 'tiktok', workspace_id: null, access_token: 't', platform_user_id: 'me', expires_at: new Date(Date.now() + 3_600_000).toISOString() })
  w.db.tables.workspaces = [{ id: 'w', owner_id: 'u', is_personal: true, tiktok_videos_this_month: 3 }]
  w.db.tables.tiktok_posts = [{ id: 't1', user_id: 'u', workspace_id: null, status: 'scheduled', scheduled_at: PAST, video_url: 'https://app.test/v.mp4', post_caption: 'Kiln', privacy_level: 'PUBLIC_TO_EVERYONE', error_message: 'an old reason', used_pack_video: false }]
  w.row = w.db.tables.tiktok_posts[0]
  w.asked = () => w.calls.filter(c => c.url.includes('/publish/')).length
  const job = w.load('lib/inngest.ts').publishScheduledTiktokPosts
  w.runTiktok = (lost = false) => job.run({
    event: { name: 'tiktok/scheduled', data: { scheduledAt: w.row.scheduled_at } },
    step: { sleepUntil: async () => {}, sendEvent: async (_n, e) => { w.events.push(e) }, run: async (name, work) => { if (lost && name.startsWith('send-')) await work(); return work() } },
  })
  return w
}

test('a TikTok job that wakes a moment early still sends the video it woke for', async () => {
  const w = tiktokWorld()
  w.row.scheduled_at = new Date(Date.now() + 1000).toISOString() // set last: loading the job takes a while
  assert.equal((await w.runTiktok()).sent, 1)
  assert.equal(w.asked(), 1)
  assert.equal(w.row.status, 'publishing')
  assert.equal(w.row.tiktok_post_id, 'v1')
  assert.equal(w.row.error_message, null, 'the note is gone once TikTok answered')
  const early = tiktokWorld()
  early.row.scheduled_at = new Date(Date.now() + 60_000).toISOString()
  assert.equal((await early.runTiktok()).total, 0, 'one due in a minute is not due')
})

test('a scheduled TikTok video is asked for once, even when its step runs again', async () => {
  const w = tiktokWorld()
  assert.equal((await w.runTiktok(true)).failed, 1)
  assert.equal(w.asked(), 1)
  assert.equal(w.row.status, 'failed')
  assert.equal(w.row.error_message, w.load('lib/tiktok-scheduled.ts').TIKTOK_NOT_CONFIRMED)
  assert.match(w.notices()[0].message, /Look at your TikTok/)
  const off = tiktokWorld({ fail: { 'update tiktok_posts': true } })
  assert.equal(await off.load('lib/tiktok-scheduled.ts').firstTiktokSend(off.db, 't1'), true, 'a note that cannot be written never stops a video')
})

// ── Telegram ─────────────────────────────────────────────────────────────────

const png = () => new Response(new Uint8Array(10), { headers: { 'content-type': 'image/png' } })
const long = 'word '.repeat(300).trim() // 1,499 characters
const sendTelegram = (w, text, files) => w.load('lib/publish/telegram.ts').publishToTelegram('u', text, undefined, files)
const methodOf = c => c.url.split('/').pop()

test('Telegram: what was typed is what goes out', async () => {
  const w = world({ platforms: { 'api.telegram.org': telegramOk } })
  await sendTelegram(w, 'I <3 you & <b>this</b>')
  const body = JSON.parse(w.calls[0].body)
  assert.equal(body.text, 'I <3 you & <b>this</b>')
  assert.ok(!('parse_mode' in body))
})

test('Telegram: text too long for a file follows it whole', async () => {
  const w = world({ platforms: { 'api.telegram.org': telegramOk } })
  assert.equal(await sendTelegram(w, long, ['https://s/a.png']), '7')
  assert.deepEqual(w.calls.map(methodOf), ['sendPhoto', 'sendMessage'])
  assert.equal(JSON.parse(w.calls[0].body).caption, '')
  assert.equal(JSON.parse(w.calls[1].body).text, long)
  const short = world({ platforms: { 'api.telegram.org': telegramOk } })
  await sendTelegram(short, 'x'.repeat(1024), ['https://s/a.png'])
  assert.deepEqual(short.calls.map(methodOf), ['sendPhoto'])
})

test('Telegram: a refused text takes its file back, so Retry leaves one of each', async () => {
  const says = (deleted, text) => ({
    'sendPhoto': telegramOk, 'sendMessage': text, 'deleteMessages': () => reply({ ok: deleted }, deleted ? 200 : 400),
  })
  const w = world({ platforms: says(true, () => reply({ description: 'Bad Request: message is odd' }, 400)) })
  await assert.rejects(sendTelegram(w, long, ['https://s/a.png']), /message is odd/)
  assert.deepEqual(JSON.parse(w.calls.at(-1).body), { chat_id: '-100', message_ids: [7] })
  const stuck = world({ platforms: says(false, () => reply({ description: 'Bad Request: message is odd' }, 400)) })
  await assert.rejects(sendTelegram(stuck, long, ['https://s/a.png']), /Delete the file in your channel, then press Retry/)
  const unsure = world({ platforms: says(true, () => { throw dropped('UND_ERR_SOCKET') }) })
  const err = await sendTelegram(unsure, long, ['https://s/a.png']).catch(e => e)
  assert.equal(err.name, 'UnconfirmedPublishError')
  assert.ok(!unsure.calls.some(c => methodOf(c) === 'deleteMessages'), 'the text may be there: nothing is taken back')
})

// ── Pictures ─────────────────────────────────────────────────────────────────

const session = { 'refreshSession': () => reply({ accessJwt: 'a', refreshJwt: 'b', did: 'did:me' }) }
const SENDERS = {
  bluesky:  { run: w => w.load('lib/publish/bluesky.ts').publishToBluesky('u', 'hi', null, undefined, ['https://s/pic']), posts: 'createRecord', refuse: { ...session, 'uploadBlob': () => reply({ message: 'no thanks' }, 400) } },
  linkedin: { run: w => w.load('lib/publish/linkedin.ts').publishToLinkedIn('u', 'hi', null, undefined, ['https://s/pic']), posts: 'ugcPosts', refuse: { 'registerUpload': () => reply({}, 400) } },
  mastodon: { run: w => w.load('lib/publish/mastodon.ts').publishToMastodon('u', 'hi', null, undefined, ['https://s/pic']), posts: 'statuses', refuse: { '/media': () => reply({ error: 'no thanks' }, 422) } },
  twitter:  { run: w => w.load('lib/publish/twitter.ts').publishToTwitter('u', 'hi', null, undefined, ['https://s/pic']), posts: '2/tweets', refuse: { 'media/upload': () => reply({ detail: 'no thanks' }, 400) } },
}
for (const [name, { run, posts, refuse }] of Object.entries(SENDERS)) {
  test(`${name}: a picture it refuses, or that is gone, stops the post with the reason`, async () => {
    const no = world({ platforms: { 'https://s/pic': png, ...refuse } })
    await assert.rejects(run(no), /would not take/)
    assert.ok(!no.calls.some(c => c.url.includes(posts)), 'the text alone is not what they wrote')
    const gone = world({ platforms: { 'https://s/pic': () => new Response('', { status: 404 }), ...session } })
    await assert.rejects(run(gone), /The picture on this post could not be read \(HTTP 404\)/)
    assert.ok(!gone.calls.some(c => c.url.includes(posts)))
  })
}

test('Discord: a picture that is gone stops the post', async () => {
  const w = world({ platforms: { 'https://s/pic': () => new Response('', { status: 404 }) } })
  await assert.rejects(w.load('lib/publish/discord.ts').publishToDiscord('u', 'hi', undefined, ['https://s/pic']), /could not be read/)
  assert.ok(!w.calls.some(c => c.url.includes('discord.com')))
})

test('X: a stock photo, whose address has no file ending, goes with the post', async () => {
  const w = world({ platforms: { 'https://images.test/photo-1': png, 'media/upload': () => reply({ data: { id: 'M' } }), '2/tweets': () => reply({ data: { id: 'T' } }) } })
  await w.load('lib/publish/twitter.ts').publishToTwitter('u', 'hi', null, undefined, ['https://images.test/photo-1?w=1080'])
  assert.deepEqual(JSON.parse(w.calls.at(-1).body).media, { media_ids: ['M'] })
})

test('pictures: too big says how big, a page instead of a picture says so, a hiccup can be tried again', async () => {
  const { fetchImage, checkImageSize } = loadWith('lib/publish/files.ts', {}, quiet)
  assert.throws(() => checkImageSize({ bytes: new Uint8Array(3_400_000), contentType: 'image/png', ext: 'png' }, 'Bluesky', 2_000_000), /3\.4 MB and Bluesky takes up to 2 MB/)
  globalThis.fetch = async () => new Response('<html>', { headers: { 'content-type': 'text/html' } })
  await assert.rejects(fetchImage('https://s/page.png'), /no longer an image file/)
  globalThis.fetch = async () => new Response('', { status: 503 })
  assert.equal((await fetchImage('https://s/hiccup.png').catch(e => e)).name, 'RetryablePublishError')
})

test('one file is read once for all the platforms getting it, and a failed read is not kept', async () => {
  const { fetchImage } = loadWith('lib/publish/files.ts', {}, quiet)
  let reads = 0
  globalThis.fetch = async () => { reads++; return reads === 1 ? new Response('', { status: 503 }) : png() }
  await fetchImage('https://s/shared.png').catch(() => {})
  const [a, b] = await Promise.all([fetchImage('https://s/shared.png'), fetchImage('https://s/shared.png')])
  assert.equal(reads, 2)
  assert.equal(a, b)
})

// ── Repeating posts ──────────────────────────────────────────────────────────

const DAILY = { is_recurring: true, recurrence_rule: 'daily', scheduled_at: '2026-12-24T10:00:00.000Z' }
const turns = w => w.db.tables.posts.filter(p => p.id !== 'p1')

test('a turn every platform refused does not end the series', async () => {
  const w = world({ post: { ...DAILY, metadata: { accounts: { telegram: 'a1' }, publish_attempts: 2, last_publish_error: 'x' } }, platforms: { 'api.telegram.org': chatNotFound } })
  await w.runJob()
  assert.equal(w.post().status, 'failed')
  const [next, ...more] = turns(w)
  assert.equal(more.length, 0, 'one next turn, not two')
  assert.equal(next.status, 'scheduled')
  assert.ok(new Date(next.scheduled_at) > new Date(), 'still to come')
  assert.equal(next.scheduled_at.slice(11), '10:00:00.000Z', 'at the same time of day')
  assert.equal(next.recurrence_parent_id, 'p1')
  assert.equal(next.content, 'Hello <b>there</b>')
  assert.deepEqual(next.metadata, { accounts: { telegram: 'a1' } }, 'the account picked goes along, the notes on this try do not')
  assert.deepEqual(w.events.filter(e => e.name === 'post/scheduled').map(e => e.data), [{ postId: next.id, scheduledAt: next.scheduled_at }])
  assert.match(w.notices()[0].message, /The next one is in your Queue\.$/)
  assert.match(w.mails[0].html, /The next one is in your Queue\./)
})

test('a turn that went out gets one next turn, whoever sent it', async () => {
  const job = world({ post: DAILY, platforms: { 'api.telegram.org': telegramOk } })
  await job.runJob()
  assert.equal(turns(job).length, 1, 'sent by the job')
  assert.deepEqual(job.notices().map(n => n.message), ['Post published successfully to Telegram.'])
  const backup = world({ post: DAILY, platforms: { 'api.telegram.org': telegramOk } })
  assert.equal((await backup.publish()).status, 200)
  assert.equal(turns(backup).length, 1, 'sent by a backup')
  const plain = world({ platforms: { 'api.telegram.org': telegramOk } })
  await plain.publish()
  assert.equal(turns(plain).length, 0, 'a post that does not repeat has none')
})

test('a turn sent on an earlier try, whose status was never saved, still gets its next one', async () => {
  const w = world({ post: { ...DAILY, platform_post_ids: { telegram: '7' } } })
  assert.equal((await w.runJob()).repaired, 'published')
  assert.equal(turns(w).length, 1)
  assert.equal(w.calls.length, 0, 'and nothing is sent again')
})

test('a post the job or a backup gives up on keeps its series, and its author hears once', async () => {
  const w = world({ post: DAILY })
  assert.equal(await w.load('lib/publish/outcome.ts').failPost(w.db, 'p1', w.send), 'failed')
  assert.equal(turns(w).length, 1)
  assert.deepEqual(w.notices().map(n => n.type), ['post_failed'])
})

test('only the job and its two backups can send a scheduled post', async () => {
  const w = world({ platforms: { 'api.telegram.org': telegramOk } })
  for (const key of [null, '', 'guess']) assert.equal((await w.publish(key)).status, 401)
  assert.equal(w.calls.length, 0)
  assert.equal(w.post().status, 'scheduled')
  assert.equal(w.post().publish_claimed_at, null, 'not even claimed')
  for (const file of ['lib/inngest.ts', 'app/api/cron/publish-scheduled/route.ts', 'app/api/admin/rescue-scheduled/route.ts']) {
    const src = readFileSync(join(repoRoot, file), 'utf8')
    const call = src.slice(src.indexOf('/api/posts/publish`')).slice(0, 260)
    assert.match(call, /'x-internal-key': process\.env\.CRON_SECRET/, file)
  }
})

test('a refused key never marks a post as failed: it stays scheduled, and the run is an error', async () => {
  const runs = {
    job: w => w.runJob(),
    backup: w => w.backup(),
    rescue: w => w.load('app/api/admin/rescue-scheduled/route.ts').POST({}),
  }
  for (const [name, run] of Object.entries(runs)) {
    const w = world({ refuseKey: true, platforms: { 'api.telegram.org': telegramOk } })
    w.db.tables.posts.push({ ...POST, id: 'p2' })
    if (name === 'job') await assert.rejects(run(w), /refused our key/)
    else {
      const res = await run(w)
      assert.equal(res.status, 500, name)
      assert.match((await res.json()).error, /refused our key/, name)
    }
    assert.deepEqual(w.db.tables.posts.map(p => p.status), ['scheduled', 'scheduled'], name)
    assert.deepEqual([w.notices(), w.mails, w.calls], [[], [], []], `${name}: nobody is told anything went wrong with their post`)
  }
  // The same three with the key accepted: each sends it.
  for (const [name, run] of Object.entries(runs)) {
    const w = world({ platforms: { 'api.telegram.org': telegramOk } })
    await run(w)
    assert.equal(w.post().status, 'published', name)
    assert.equal(w.calls.filter(c => c.url.includes('api.telegram.org')).length, 1, name)
  }
})

test('a key that is missing, empty or different on either side claims nothing, fails nothing and sends nothing', async t => {
  const { CRON_SECRET } = process.env
  process.env.INTERNAL_CRON_TOKEN = 'deploy' // the backup's own second way in, so it gets as far as the publisher
  t.after(() => { process.env.CRON_SECRET = CRON_SECRET; delete process.env.INTERNAL_CRON_TOKEN })
  const runs = {
    job: w => w.runJob(),
    backup: w => w.backup('Bearer deploy'),
    rescue: w => w.load('app/api/admin/rescue-scheduled/route.ts').POST({}),
  }
  const pairs = [[undefined, 'secret'], ['', 'secret'], ['old', 'secret'], ['secret', undefined], ['secret', ''], [undefined, undefined], ['', '']]
  for (const [ours, server] of pairs) for (const [name, run] of Object.entries(runs)) {
    if (ours === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = ours
    const w = world({ server, platforms: { 'api.telegram.org': telegramOk } }), why = `${name}, ours ${ours}, theirs ${server}`
    w.db.tables.posts.push({ ...POST, id: 'p2' })
    const before = JSON.stringify(w.db.tables.posts)
    if (name === 'job') await assert.rejects(run(w), /refused our key/, why)
    else assert.equal((await run(w)).status, 500, why)
    assert.equal(JSON.stringify(w.db.tables.posts), before, why)
    assert.deepEqual([w.notices(), w.mails, w.hooks, w.calls], [[], [], [], []], why)
  }
})

test('the backup runs only for a key that is set', async () => {
  const w = world({ platforms: { 'api.telegram.org': telegramOk } })
  for (const auth of [null, '', 'Bearer ', 'Bearer undefined', 'Bearer null', 'Bearer guess']) assert.equal((await w.backup(auth)).status, 401, String(auth))
  assert.deepEqual([w.post().status, w.calls], ['scheduled', []])
  assert.equal((await w.backup('Bearer secret')).status, 200)
  assert.equal(w.post().status, 'published')
})

test('three turns in a row that went nowhere stop the series, and it says so', async () => {
  const past = [1, 2].map(n => ({ ...POST, ...DAILY, id: `old${n}`, status: 'failed', recurrence_parent_id: 'old0', scheduled_at: `2026-12-2${n}T10:00:00.000Z` }))
  const start = extra => {
    const w = world({ post: { ...DAILY, recurrence_parent_id: 'old0' }, platforms: { 'api.telegram.org': chatNotFound } })
    w.db.tables.posts.push(...past.map((p, i) => ({ ...p, ...extra?.[i] })))
    return w
  }
  const stopped = start()
  await stopped.runJob()
  assert.equal(stopped.db.tables.posts.length, 3, 'nothing new')
  assert.match(stopped.notices()[0].message, /has not gone out 3 times in a row, so SocialMate stopped it/)
  const between = start([{}, { status: 'published' }])
  await between.runJob()
  assert.equal(between.db.tables.posts.length, 4, 'one good turn in between and it goes on')
})

test('the next turn is never doubled, never in the past, and never after the end date', async () => {
  const { nextTurnAt, scheduleNextTurn, nextOccurrence } = loadWith('lib/publish/series.ts', {}, quiet)
  const now = new Date('2026-12-28T12:00:00Z')
  assert.equal(nextTurnAt({ ...POST, ...DAILY }, now).toISOString(), '2026-12-29T10:00:00.000Z', 'four days late: the missed ones are not made up for')
  assert.equal(nextTurnAt({ ...POST, ...DAILY, recurrence_end_date: '2026-12-29T00:00:00Z' }, now), null)
  assert.equal(nextTurnAt({ ...POST, ...DAILY, scheduled_at: '2026-12-28T12:20:00Z', metadata: { original_scheduled_at: '2026-12-28T11:00:00Z' } }, now).toISOString(), '2026-12-29T11:00:00.000Z', 'a second try does not move the series')
  const steps = { daily: '2027-02-01', weekly: '2027-02-07', biweekly: '2027-02-14', monthly: '2027-02-28' }
  for (const [rule, day] of Object.entries(steps)) assert.equal(nextOccurrence(new Date('2027-01-31T10:00:00Z'), rule).toISOString().slice(0, 10), day, rule)

  const w = world({ post: DAILY })
  w.db.tables.posts.push({ ...POST, ...DAILY, id: 'p2', recurrence_parent_id: 'p1', scheduled_at: '2099-01-01T10:00:00.000Z' })
  assert.equal(await scheduleNextTurn(w.db, w.post(), w.send), 'scheduled')
  assert.equal(w.db.tables.posts.length, 2, 'already there')
  const broken = world({ post: DAILY, fail: { 'insert posts': true } })
  assert.equal(await scheduleNextTurn(broken.db, broken.post(), broken.send), 'not_saved')
})

// ── The screens ──────────────────────────────────────────────────────────────

test('a reason names its platform once', () => {
  const { reasonLines } = loadWith('lib/publish/reasons.ts')
  assert.deepEqual(reasonLines({ twitter: 'X token expired.', telegram: 'Too long.' }), ['X token expired.', 'Telegram: Too long.'])
})

test('the Queue and the notices show the whole of it, and a retry that failed is not called a success', () => {
  const read = f => readFileSync(join(repoRoot, f), 'utf8')
  const queue = read('app/queue/page.tsx')
  assert.equal(queue.match(/<Reasons post=\{post\} \/>/g)?.length, 2, 'on failed posts and on partial ones')
  assert.doesNotMatch(queue.match(/function Reasons[\s\S]*?\n\}/)[0], /truncate|line-clamp/)
  assert.match(queue, /else showToast\('It still did not go out[^']*', 'error'\)/)
  assert.doesNotMatch(read('app/notifications/page.tsx').match(/<p [^>]*>\{n\.title\}/)[0], /truncate/)
  const bell = read('components/NotificationBell.tsx')
  assert.match(bell, /if \(onNavigate\) \{\s*return \(\s*<Link href="\/notifications"/, 'on a phone the list opened past the edge of the menu')
  assert.match(read('components/Sidebar.tsx'), /<NotificationBell onNavigate=\{onNavClick\} \/>/)
})

test('the bell gets a title and a message, not the two run together', async () => {
  const at = '2026-12-24T12:00:00Z'
  const db = fakeDb({ notifications: [
    { id: 1, user_id: 'u1', type: 'post_failed', title: 'A scheduled post did not go out', message: 'Telegram: Chat not found.', data: { href: '/queue' }, is_read: false, created_at: at },
    { id: 2, user_id: 'u1', type: 'system', title: '', message: 'Welcome', data: null, is_read: true, created_at: at },
    { id: 3, user_id: 'u2', type: 'system', title: 'Someone else', message: 'Private', data: null, is_read: false, created_at: at },
  ] })
  const { GET } = loadWith('app/api/notifications/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) },
    '@supabase/ssr': { createServerClient: () => db },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user: { id: 'u1' } } }) },
  })
  const { body } = await GET()
  assert.deepEqual(body.notifications.map(n => [n.title, n.message, n.action_url, n.read]), [
    ['A scheduled post did not go out', 'Telegram: Chat not found.', '/queue', false],
    ['Welcome', null, null, true],
  ])
  // Every field the bell reads is one the route sends.
  const bell = readFileSync(join(repoRoot, 'components/NotificationBell.tsx'), 'utf8')
  const read = new Set(Array.from(bell.matchAll(/\bn\.([a-z_]+)/g), m => m[1]))
  assert.deepEqual(Array.from(read).filter(field => !(field in body.notifications[0])), [])
})
