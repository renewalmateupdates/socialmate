#!/usr/bin/env node
/**
 * Tests that what people type into our feedback forms is actually kept.
 *
 * Dec 4, 2026: the ideas box on /roadmap and the "notify me" box on /create
 * posted to a route that inserted a column the table never had, and answered
 * success, so every one was lost. The schema audit could not see it, because
 * the route called the database's REST address by hand. The same day: the
 * feedback widget's email box was dropped for visitors who weren't signed in.
 *
 *   node scripts/test-feedback-forms.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs } from './lib/load-ts.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')

function loadFeedbackRoute({ user = null, insertError = null, admin = null, rows = [], today = 0 } = {}) {
  const saved = []
  const sent = []
  const stubs = {
    'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set: () => {} }) },
    '@supabase/ssr': {
      createServerClient: () => ({
        from: table => ({ insert: async row => { saved.push({ table, row }); return { error: insertError } } }),
      }),
    },
    resend: { Resend: class { emails = { send: async mail => { sent.push(mail); return {} } } } },
    '@/lib/admin-auth': { requireAdmin: async () => admin },
    '@/lib/supabase-admin': {
      getSupabaseAdmin: () => ({ from: () => ({
        select: () => ({ eq: () => ({ limit: async () => ({ data: [] }) }), gte: async () => ({ count: today, error: null }) }),
        update: change => ({ eq: (_c, id) => ({ is: (column, value) => ({ select: async () => {
          const hit = rows.filter(r => r.id === id && r[column] === value)
          hit.forEach(r => Object.assign(r, change))
          return { data: hit.map(r => ({ id: r.id })), error: null }
        } }) }) }),
      }) }),
    },
    '@/lib/mail': { REPLY_TO: 'reply@example.com', logIfRejected: async (_label, p) => p },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    // The real ones: how the form counts its day, and how text goes into an email.
    '@/lib/open-forms': loadTs(join(root, 'lib/open-forms.ts')),
    '@/lib/iris-email': loadTs(join(root, 'lib/iris-email.ts')),
  }
  const { outputText } = ts.transpileModule(read('app/api/feedback/route.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, name => {
    assert.ok(name in stubs, `no stub for ${name}`)
    return stubs[name]
  })
  return { post: body => mod.exports.POST({ json: async () => body }), patch: body => mod.exports.PATCH({ json: async () => body }), saved, sent }
}

test("a signed-out visitor's address is kept, so a reply can reach them", async () => {
  const route = loadFeedbackRoute()
  const res = await route.post({ type: 'feature', message: ' Add polls ', email: ' fan@example.com ' })
  assert.equal(res.status, 200)
  assert.deepEqual(route.saved, [{ table: 'feedback', row: { user_id: null, type: 'feature', message: 'Add polls', email: 'fan@example.com' } }])
  assert.match(route.sent[0].html, /fan@example\.com \(not signed in\)/)
})

test("a signed-in person keeps their account's address unless they typed another", async () => {
  const route = loadFeedbackRoute({ user: { id: 'u1', email: 'account@example.com' } })
  await route.post({ type: 'bug', message: 'x' })
  await route.post({ type: 'bug', message: 'x', email: 'other@example.com' })
  await route.post({ type: 'bug', message: 'x', email: 'not an address' })
  assert.deepEqual(route.saved.map(s => [s.row.user_id, s.row.email]),
    [['u1', 'account@example.com'], ['u1', 'other@example.com'], ['u1', 'account@example.com']])
})

test('what a visitor types reaches the admin email as text, not markup', async () => {
  const route = loadFeedbackRoute()
  await route.post({ type: 'general', message: '<a href="https://example.com">reset your password</a>' })
  assert.ok(!route.sent[0].html.includes('<a href="https://example.com"'))
  assert.match(route.sent[0].html, /&lt;a href=&quot;https:\/\/example\.com&quot;&gt;/)
})

test('past the day’s emails a message is still saved, and past the day’s rows it is refused', async () => {
  const { FORM_EMAILS_PER_DAY, FORM_ROWS_PER_DAY } = loadTs(join(root, 'lib/open-forms.ts'))
  const busy = loadFeedbackRoute({ today: FORM_EMAILS_PER_DAY })
  assert.equal((await busy.post({ type: 'bug', message: 'x' })).status, 200)
  assert.deepEqual([busy.saved.length, busy.sent.length], [1, 0])
  const full = loadFeedbackRoute({ today: FORM_ROWS_PER_DAY })
  assert.equal((await full.post({ type: 'bug', message: 'x' })).status, 429)
  assert.deepEqual([full.saved.length, full.sent.length], [0, 0])
})

test('a failed save answers with an error and sends nothing', async () => {
  const route = loadFeedbackRoute({ insertError: { message: 'nope' } })
  const res = await route.post({ type: 'feature', message: 'x' })
  assert.equal(res.status, 500)
  assert.equal(route.sent.length, 0)
})

test('clearing takes a message off the list, keeps it, emails nobody, and can be undone', async () => {
  const rows = [{ id: 'f1', message: 'Kdk', replied_at: null, reply_message: null }, { id: 'f2', message: 'Hi', replied_at: '2026-12-01', reply_message: 'Hello' }]
  assert.equal((await loadFeedbackRoute({ rows }).patch({ id: 'f1', cleared: true })).status, 403, 'admins only')
  assert.equal(rows[0].replied_at, null)

  const route = loadFeedbackRoute({ rows, admin: { email: 'boss@example.com' } })
  assert.equal((await route.patch({ id: 'f1', cleared: true })).status, 200)
  assert.ok(rows[0].replied_at)
  assert.equal(rows[0].message, 'Kdk')
  assert.equal(rows[0].reply_message, null)
  assert.deepEqual(route.sent, [])

  assert.equal((await route.patch({ id: 'f1', cleared: false })).status, 200)
  assert.equal(rows[0].replied_at, null)

  assert.equal((await route.patch({ id: 'f2', cleared: false })).status, 404, 'a real reply is never undone')
  assert.equal(rows[1].replied_at, '2026-12-01')
  assert.equal((await route.patch({ id: 'f1' })).status, 400)
})

test('a reply counts as sent only when the email went out, and is text, not markup', async () => {
  const run = async refused => {
    const mails = [], changes = []
    const { outputText } = ts.transpileModule(read('app/api/feedback/reply/route.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } })
    const user = { email: process.env.ADMIN_EMAIL || 'boss@example.com' }, before = process.env.ADMIN_EMAIL
    process.env.ADMIN_EMAIL = user.email
    const table = { select: () => ({ eq: () => ({ single: async () => ({ data: { id: 'f1', email: 'fan@example.com', message: '<b>hi</b>' } }) }) }), update: c => ({ eq: async () => { changes.push(c); return { error: null } } }) }
    const stubs = {
      'next/server': { NextResponse: { json: (body, init) => ({ status: init?.status ?? 200, body }) } },
      'next/headers': { cookies: async () => ({ getAll: () => [], set: () => {} }) },
      '@supabase/ssr': { createServerClient: () => ({}) },
      '@supabase/supabase-js': { createClient: () => ({ from: () => table }) },
      resend: { Resend: class { emails = { send: async mail => { mails.push(mail); return refused ? { error: { message: 'quota' } } : { data: {} } } } } },
      '@/lib/mail': { logIfRejected: async (_l, p) => p },
      '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
    }
    const mod = { exports: {} }
    new Function('module', 'exports', 'require', outputText)(mod, mod.exports, name => { assert.ok(name in stubs, `no stub for ${name}`); return stubs[name] })
    const res = await mod.exports.POST({ json: async () => ({ feedback_id: 'f1', reply_message: 'Thanks <3\nJoshua' }) })
    if (before === undefined) delete process.env.ADMIN_EMAIL
    return { status: res.status, mails, changes }
  }
  const ok = await run(false)
  assert.equal(ok.status, 200)
  assert.equal(ok.changes[0].reply_message, 'Thanks <3\nJoshua')
  assert.match(ok.mails[0].html, /&lt;b&gt;hi&lt;\/b&gt;[\s\S]*Thanks &lt;3<br>Joshua/)
  const no = await run(true)
  assert.equal(no.status, 502)
  assert.deepEqual(no.changes, [], 'it stays on the list')
})

test('both idea forms use the feedback inbox and admit a failure', () => {
  for (const file of ['app/roadmap/RoadmapClient.tsx', 'app/create/CreatePageClient.tsx']) {
    const src = read(file)
    assert.match(src, /fetch\('\/api\/feedback'/, file)
    assert.match(src, /type:\s*'feature'/, file)
    assert.match(src, /if \(!res\.ok\) throw/, file)
    assert.ok(!src.includes('/api/feature-requests'), file)
  }
})

function sources(dir) {
  return readdirSync(join(root, dir)).flatMap(name => {
    const rel = `${dir}/${name}`
    if (statSync(join(root, rel)).isDirectory()) return sources(rel)
    return /\.(ts|tsx)$/.test(name) ? [rel] : []
  })
}

test('no code calls the database by hand, where the schema audit cannot see its columns', () => {
  const byHand = ['app', 'lib', 'components', 'hooks', 'contexts']
    .flatMap(sources)
    .filter(file => read(file).includes('/rest/v1/'))
  assert.deepEqual(byHand, [], 'use supabase.from(), which scripts/audit-schema-drift.py reads')
})
