#!/usr/bin/env node
/**
 * Tests for browser push: lib/web-push-send.ts (one push to every device a person
 * has), lib/push-messages.ts (what Settings says), lib/web-push-server.ts (the
 * signed sender), the four /api/notifications routes, the hook and Settings.
 *
 * `push_subscriptions` has never held a row, so none of this had ever run for a
 * real person. Found on Dec 2, 2026, reading why the table is empty:
 *   - the send and test routes read the person's subscription with
 *     `.maybeSingle()`, which fails with "multiple rows" for anyone who turned
 *     push on in two browsers;
 *   - the hook threw away the answer to /subscribe, so Settings read "Active"
 *     while the account held nothing, and the Send test button threw away its
 *     own answer;
 *   - turning push off in one browser deleted every device's row.
 *
 *   node scripts/test-push.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')

// Loads lib/*.ts the way the app would. Relative imports load from the repo;
// anything else (web-push) is the real package.
const cache = new Map()
function load(rel) {
  if (cache.has(rel)) return cache.get(rel).exports
  const mod = { exports: {} }
  cache.set(rel, mod)
  const localRequire = id => (id.startsWith('./') ? load(join(dirname(rel), `${id.slice(2)}.ts`).replace(/\\/g, '/')) : require(id))
  new Function('module', 'exports', 'require', ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(mod, mod.exports, localRequire)
  return mod.exports
}

const { sendToDevices, deliverPush, deliveryAnswer, MAX_PUSH_DEVICES } = load('lib/web-push-send.ts')
const { subscribeFailureMessage, testOutcome } = load('lib/push-messages.ts')

const row = (n, over = {}) => ({ endpoint: `https://push.example/device-${n}`, p256dh: `p256dh-${n}`, auth_key: `auth-${n}`, ...over })
const httpError = code => Object.assign(new Error('push service said no'), { statusCode: code })

// Runs fn with console.warn and console.error captured, and returns [result, lines].
async function quiet(fn) {
  const { warn, error } = console
  const lines = []
  console.warn = (...a) => lines.push(a.join(' '))
  console.error = (...a) => lines.push(a.join(' '))
  try {
    return [await fn(), lines]
  } finally {
    console.warn = warn
    console.error = error
  }
}

// A stand-in for the Supabase admin client: records each query, answers reads with
// `rows` and deletes with `deleteError`. Awaiting a builder runs it, as in supabase-js.
function fakeDb({ rows = [], readError = null, deleteError = null } = {}) {
  const queries = []
  return {
    queries,
    from(table) {
      const q = { table, op: 'select', filters: [], limit: null }
      const b = {
        select(columns) { q.columns = columns; return b },
        delete() { q.op = 'delete'; return b },
        eq(column, value) { q.filters.push(['eq', column, value]); return b },
        in(column, values) { q.filters.push(['in', column, values]); return b },
        limit(n) { q.limit = n; return b },
        then(resolve, reject) {
          queries.push({ ...q })
          const answer = q.op === 'select'
            ? { data: readError ? null : rows, error: readError }
            : { data: null, error: deleteError }
          return Promise.resolve(answer).then(resolve, reject)
        },
      }
      return b
    },
  }
}

// ── sendToDevices ───────────────────────────────────────────────────────────

test('every device is sent the same payload with its own endpoint and keys', async () => {
  const calls = []
  const result = await sendToDevices([row(1), row(2)], '{"title":"hi"}', async (target, payload) => { calls.push({ target, payload }) })
  assert.deepEqual(result, { sent: 2, failed: 0, gone: [], reasons: [] })
  assert.deepEqual(calls.map(c => c.target), [
    { endpoint: 'https://push.example/device-1', keys: { p256dh: 'p256dh-1', auth: 'auth-1' } },
    { endpoint: 'https://push.example/device-2', keys: { p256dh: 'p256dh-2', auth: 'auth-2' } },
  ])
  assert.ok(calls.every(c => c.payload === '{"title":"hi"}'))
})

test('one device failing never stops the others', async () => {
  let attempts = 0
  const result = await sendToDevices([row(1), row(2), row(3)], 'x', async target => {
    attempts += 1
    if (target.endpoint.endsWith('device-2')) throw httpError(500)
  })
  assert.equal(attempts, 3)
  assert.deepEqual(result, { sent: 2, failed: 1, gone: [], reasons: ['500'] })
})

test('404 and 410 mean the device is gone, and are not counted as failures', async () => {
  const result = await sendToDevices([row(1), row(2), row(3), row(4)], 'x', async target => {
    if (target.endpoint.endsWith('device-1')) throw httpError(410)
    if (target.endpoint.endsWith('device-2')) throw httpError(404)
    if (target.endpoint.endsWith('device-3')) throw httpError(429)
  })
  assert.deepEqual(result.gone, ['https://push.example/device-1', 'https://push.example/device-2'])
  assert.equal(result.sent, 1)
  assert.equal(result.failed, 1)
  assert.deepEqual(result.reasons, ['429'])
})

test('a failure with no HTTP answer is reported as "error", and an endpoint never appears in a reason', async () => {
  const result = await sendToDevices([row(1), row(2)], 'x', async target => {
    throw new Error(`socket hang up while posting to ${target.endpoint}`)
  })
  assert.deepEqual(result.reasons, ['error', 'error'])
  assert.ok(!JSON.stringify(result).includes('push.example'))
})

test('no devices, no sends', async () => {
  let attempts = 0
  const result = await sendToDevices([], 'x', async () => { attempts += 1 })
  assert.equal(attempts, 0)
  assert.deepEqual(result, { sent: 0, failed: 0, gone: [], reasons: [] })
})

// ── deliverPush ─────────────────────────────────────────────────────────────

test('delivery reads this person\'s devices up to the limit, sends to all, and deletes only the gone ones of theirs', async () => {
  const db = fakeDb({ rows: [row(1), row(2), row(3)] })
  const sentTo = []
  const [delivery, lines] = await quiet(() => deliverPush(db, async target => {
    sentTo.push(target.endpoint)
    if (target.endpoint.endsWith('device-2')) throw httpError(410)
  }, 'user-1', 'payload'))

  assert.equal(sentTo.length, 3)
  assert.equal(delivery.kind, 'done')
  assert.equal(delivery.result.sent, 2)
  assert.equal(delivery.removed, 1)

  const [read, removal] = db.queries
  assert.equal(read.table, 'push_subscriptions')
  assert.equal(read.op, 'select')
  assert.deepEqual(read.filters, [['eq', 'user_id', 'user-1']])
  assert.equal(read.limit, MAX_PUSH_DEVICES)
  assert.equal(removal.op, 'delete')
  assert.deepEqual(removal.filters, [['eq', 'user_id', 'user-1'], ['in', 'endpoint', ['https://push.example/device-2']]])
  assert.equal(db.queries.length, 2)
  assert.ok(!lines.join('\n').includes('push.example'), 'a log line carried an endpoint')
})

test('a person with no device is told so, and nothing is sent or deleted', async () => {
  const db = fakeDb({ rows: [] })
  let attempts = 0
  const delivery = await deliverPush(db, async () => { attempts += 1 }, 'user-1', 'payload')
  assert.deepEqual(delivery, { kind: 'none' })
  assert.equal(attempts, 0)
  assert.equal(db.queries.length, 1)
})

test('a failed read is reported and logged, never read as "no devices"', async () => {
  const db = fakeDb({ readError: { message: 'connection refused' } })
  let attempts = 0
  const [delivery, lines] = await quiet(() => deliverPush(db, async () => { attempts += 1 }, 'user-1', 'payload'))
  assert.deepEqual(delivery, { kind: 'read_failed' })
  assert.equal(attempts, 0)
  assert.ok(lines.some(l => l.includes('connection refused')))
})

test('a failed delete is logged and not counted as removed', async () => {
  const db = fakeDb({ rows: [row(1)], deleteError: { message: 'timeout' } })
  const [delivery, lines] = await quiet(() => deliverPush(db, async () => { throw httpError(410) }, 'user-1', 'payload'))
  assert.equal(delivery.removed, 0)
  assert.deepEqual(delivery.result.gone, ['https://push.example/device-1'])
  assert.ok(lines.some(l => l.includes('timeout')))
})

test('the answer says how many devices took the message', () => {
  const done = (sent, failed, removed) => ({ kind: 'done', removed, result: { sent, failed, gone: [], reasons: [] } })
  assert.deepEqual(deliveryAnswer(done(2, 1, 0)), { status: 200, body: { ok: true, sent: 2, failed: 1, removed: 0 } })
  assert.deepEqual(deliveryAnswer(done(0, 0, 1)), { status: 200, body: { ok: false, reason: 'Subscription expired', sent: 0, failed: 0, removed: 1 } })
  assert.deepEqual(deliveryAnswer(done(0, 2, 0)), { status: 500, body: { ok: false, error: 'Failed to send push notification', sent: 0, failed: 2, removed: 0 } })
  assert.deepEqual(deliveryAnswer({ kind: 'none' }), { status: 200, body: { ok: false, reason: 'No subscription found' } })
  assert.equal(deliveryAnswer({ kind: 'read_failed' }).status, 500)
})

// ── what Settings says ──────────────────────────────────────────────────────

test('a failed save says why, in words', () => {
  assert.match(subscribeFailureMessage(401), /signed out/)
  assert.match(subscribeFailureMessage(409), new RegExp(`${MAX_PUSH_DEVICES} devices`))
  assert.match(subscribeFailureMessage(400), /another browser/)
  assert.match(subscribeFailureMessage(500), /Try again/)
})

test('the test answer becomes one honest line, and only an empty account asks for a second try', () => {
  assert.deepEqual(testOutcome({ status: 200, ok: true, sent: 1, failed: 0, removed: 0 }), {
    ok: true, resave: false, text: 'Sent to 1 device. It should show up in a few seconds.',
  })
  const some = testOutcome({ status: 200, ok: true, sent: 2, failed: 1, removed: 3 })
  assert.equal(some.ok, true)
  assert.match(some.text, /^Sent to 2 devices\./)
  assert.match(some.text, /1 device did not accept it\./)
  assert.match(some.text, /3 expired devices were removed\./)

  const empty = testOutcome({ status: 200, ok: false, reason: 'No subscription found' })
  assert.deepEqual([empty.ok, empty.resave], [false, true])
  for (const other of [
    { status: 200, ok: false, reason: 'Subscription expired', removed: 1 },
    { status: 500, ok: false, error: 'Failed to send push notification', failed: 1 },
    { status: 401 },
    { status: 500 },
  ]) {
    const o = testOutcome(other)
    assert.equal(o.ok, false)
    assert.equal(o.resave, false)
    assert.ok(o.text.length > 20)
  }
})

// ── the signed sender ───────────────────────────────────────────────────────

test('without usable VAPID keys there is no sender, the log carries no key, and with them there is one', async () => {
  const webpush = require('web-push')
  const { vapidSender } = load('lib/web-push-server.ts')
  const saved = {
    pub: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    priv: process.env.VAPID_PRIVATE_KEY,
    subject: process.env.VAPID_SUBJECT,
  }
  try {
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    delete process.env.VAPID_PRIVATE_KEY
    const [none, noneLines] = await quiet(async () => vapidSender())
    assert.equal(none, null)
    assert.equal(noneLines.length, 1)

    const keys = webpush.generateVAPIDKeys()
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = keys.publicKey
    process.env.VAPID_PRIVATE_KEY = keys.privateKey
    assert.equal(typeof vapidSender(), 'function')

    process.env.VAPID_PRIVATE_KEY = 'not-a-real-private-key'
    const [bad, badLines] = await quiet(async () => vapidSender())
    assert.equal(bad, null)
    assert.ok(!badLines.join('\n').includes('not-a-real-private-key'))
    assert.ok(!badLines.join('\n').includes(keys.publicKey))
  } finally {
    for (const [name, value] of [['NEXT_PUBLIC_VAPID_PUBLIC_KEY', saved.pub], ['VAPID_PRIVATE_KEY', saved.priv], ['VAPID_SUBJECT', saved.subject]]) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
})

test('the VAPID subject is the support address unless the environment names another', async () => {
  const webpush = require('web-push')
  const { vapidSender } = load('lib/web-push-server.ts')
  const keys = webpush.generateVAPIDKeys()
  const saved = {
    pub: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    priv: process.env.VAPID_PRIVATE_KEY,
    subject: process.env.VAPID_SUBJECT,
    set: webpush.setVapidDetails,
  }
  const subjects = []
  webpush.setVapidDetails = (subject, ...rest) => { subjects.push(subject); return saved.set.call(webpush, subject, ...rest) }
  try {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = keys.publicKey
    process.env.VAPID_PRIVATE_KEY = keys.privateKey
    delete process.env.VAPID_SUBJECT
    vapidSender()
    process.env.VAPID_SUBJECT = 'mailto:push-contact@example.com'
    vapidSender()
    assert.deepEqual(subjects, ['mailto:socialmatehq@gmail.com', 'mailto:push-contact@example.com'])
  } finally {
    webpush.setVapidDetails = saved.set
    for (const [name, value] of [['NEXT_PUBLIC_VAPID_PUBLIC_KEY', saved.pub], ['VAPID_PRIVATE_KEY', saved.priv], ['VAPID_SUBJECT', saved.subject]]) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
})

// ── the routes, the hook and Settings ───────────────────────────────────────

test('both routes that send a push use the shared delivery and the signed sender', () => {
  for (const [name, path] of [['send', 'app/api/notifications/send/route.ts'], ['test', 'app/api/notifications/test/route.ts']]) {
    const src = read(path)
    assert.match(src, /deliverPush\(getSupabaseAdmin\(\), send,/, name)
    assert.match(src, /const send = vapidSender\(\)/, name)
    assert.match(src, /Push is not configured/, name)
    assert.doesNotMatch(src, /maybeSingle|\.single\(/, `${name} reads one row for a person who can have many`)
    assert.doesNotMatch(src, /require\('web-push'\)/, `${name} builds its own sender`)
    assert.doesNotMatch(src, /console\.error\([^)]*, err\)/, `${name} logs a whole error, which can carry the endpoint`)
  }
})

test('the delivery reads a limited number of rows, never one, and deletes only this person\'s expired devices', () => {
  // The file's own comments name `.maybeSingle()` to explain the bug, so look at code only.
  const lib = read('lib/web-push-send.ts').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')
  assert.match(lib, /\.eq\('user_id', userId\)\s*\.limit\(MAX_PUSH_DEVICES\)/)
  assert.match(lib, /\.delete\(\)\s*\.eq\('user_id', userId\)\s*\.in\('endpoint', result\.gone\)/)
  assert.doesNotMatch(lib, /maybeSingle|\.single\(/)
})

test('turning push off in one browser removes that browser, and an older page still removes all', () => {
  const src = read('app/api/notifications/unsubscribe/route.ts')
  assert.match(src, /typeof input\?\.endpoint === 'string'/)
  assert.match(src, /if \(endpoint\) removal = removal\.eq\('endpoint', endpoint\)/)
  assert.match(src, /\.eq\('user_id', user\.id\)/)
})

test('subscribing checks the shape of the subscription and keeps the device limit', () => {
  const src = read('app/api/notifications/subscribe/route.ts')
  assert.match(src, /startsWith\('https:\/\/'\)/)
  assert.match(src, /MAX_PUSH_DEVICES \+ 1/)
  assert.match(src, /otherDevices >= MAX_PUSH_DEVICES/)
  assert.match(src, /status: 409/)
  assert.match(src, /onConflict: 'endpoint'/)
})

test('the hook checks the answer to the save, sends its endpoint on the way out, asks permission first and can test', () => {
  const hook = read('hooks/usePushNotifications.ts')
  assert.match(hook, /res\.ok \? null : subscribeFailureMessage\(res\.status\)/)
  assert.match(hook, /body: JSON\.stringify\(\{ endpoint \}\)/)
  assert.ok(
    hook.indexOf('Notification.requestPermission()') < hook.indexOf("serviceWorker.register('/sw.js')"),
    'the permission request must come before the first await that is not the request itself',
  )
  assert.match(hook, /if \(problem\) \{[\s\S]{0,300}sub\.unsubscribe\(\)/, 'a subscription the account never got must not stay in the browser')
  assert.match(hook, /sendTest/)
  assert.match(hook, /return \{ isSupported, permission, isSubscribed, isLoading, error, subscribe, unsubscribe, sendTest \}/)
})

test('Settings shows the error and the result of the test, and no longer drops the answer', () => {
  const page = read('app/settings/page.tsx')
  assert.match(page, /await pushSendTest\(\)/)
  assert.match(page, /\{pushError && \(/)
  assert.match(page, /\{pushTest && !pushTest\.busy && \(/)
  assert.doesNotMatch(page, /fetch\('\/api\/notifications\/test'/)
})
