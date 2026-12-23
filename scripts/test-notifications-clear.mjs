#!/usr/bin/env node
/**
 * Clearing notifications clears the badge (Dec 23, 2026).
 *
 * The badge counts every unread row. The page and the bell list the newest 50,
 * and "Mark all read" on the page marked only the ids it had loaded, so 31
 * older ones stayed unread with no button left to clear them.
 *
 *   node scripts/test-notifications-clear.mjs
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
const read = rel => readFileSync(join(root, rel), 'utf8')
const code = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')

/** The real route, over a table held in memory. */
function route(rows, user = { id: 'me' }) {
  const from = () => {
    const where = []
    let patch = null
    const q = {
      update(v) { patch = v; return q },
      eq(col, val) { where.push([col, val]); return q },
      then(done) {
        for (const r of rows) if (where.every(([c, v]) => r[c] === v)) Object.assign(r, patch)
        return Promise.resolve({ error: null }).then(done)
      },
    }
    return q
  }
  const stubs = {
    'next/server': { NextResponse: { json: (body, init) => ({ body, status: init?.status ?? 200 }) } },
    'next/headers': { cookies: async () => ({ getAll: () => [], set() {} }) },
    '@supabase/ssr': { createServerClient: () => ({ from }) },
    '@/lib/mfa': { getSignedInUser: async () => ({ data: { user } }) },
  }
  const { outputText } = ts.transpileModule(read('app/api/notifications/route.ts'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, id => stubs[id])
  return body => mod.exports.PATCH({ json: async () => body })
}

test('mark all read reaches the ones past the newest 50, and only mine', async () => {
  const rows = Array.from({ length: 81 }, (_, i) => ({ id: String(i), user_id: 'me', is_read: false }))
  rows.push({ id: 'x', user_id: 'someone-else', is_read: false })
  const res = await route(rows)({ markAllRead: true })
  assert.equal(res.status, 200)
  assert.equal(rows.filter(r => r.user_id === 'me' && !r.is_read).length, 0)
  assert.equal(rows.at(-1).is_read, false)
})

test('signed out is refused', async () => {
  assert.equal((await route([], null)({ markAllRead: true })).status, 401)
})

test('the page and the bell clear through the route, never by the ids they loaded', () => {
  const page = code(read('app/notifications/page.tsx'))
  const bell = code(read('components/NotificationBell.tsx'))
  assert.doesNotMatch(page, /\.in\(\s*'id'/)
  for (const src of [page, bell]) {
    assert.match(src, /markAllRead: true/)
    assert.match(src, /res\??\.ok/, 'says read only once the server has')
    assert.match(src, /unreadCount = Math\.max\(/, 'the button shows whenever the badge does')
  }
  assert.match(page, /\.eq\('is_read', false\)/, 'older unread ones are listed too')
})
