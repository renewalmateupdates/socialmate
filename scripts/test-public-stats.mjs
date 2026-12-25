#!/usr/bin/env node
/**
 * The homepage's two numbers (/api/stats/public). It read every account's plan for every
 * visitor, and told anyone who asked how many pay (Dec 25, 2026).
 *
 *   node scripts/test-public-stats.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith } from './lib/load-ts.mjs'
import { fakeDb } from './lib/fake-db.mjs'

const ask = async fail => {
  const db = fakeDb({ user_settings: [{ plan: 'pro' }, { plan: 'free' }, { plan: 'agency' }], posts: [{ status: 'published' }, { status: 'published' }, { status: 'draft' }] }, { fail })
  const read = [], from = db.from
  db.from = table => { const q = from(table), select = q.select; q.select = (c, o) => { read.push(o); return select(c, o) }; return q }
  const { GET } = loadWith('app/api/stats/public/route.ts', {
    'next/server': { NextResponse: { json: (body, init) => ({ body, cache: init.headers['Cache-Control'] }) } },
    '@/lib/supabase-admin': { getSupabaseAdmin: () => db },
  }, { console: { ...console, warn() {} } })
  return { ...(await GET()), read }
}

test('it counts without reading a row, tells two numbers and nothing about plans', async () => {
  const { body, read } = await ask()
  assert.deepEqual(body, { total: 3, posts_published: 2 })
  assert.deepEqual(read, [{ count: 'exact', head: true }, { count: 'exact', head: true }])
})

test('one answer serves everyone for an hour, and a failed one serves nobody else', async () => {
  assert.match((await ask()).cache, /^public, s-maxage=3600\b/)
  const down = await ask({ 'select user_settings': true })
  assert.equal(down.cache, 'no-store')
  assert.equal(down.body.total, 0, 'and 0 is what hides the numbers on the page')
})
