#!/usr/bin/env node
/**
 * A link to a Studio Stax listing always goes somewhere (Dec 25, 2026).
 *
 * One to a listing that has been taken down answered with an error page: the redirect was
 * given "/studio-stax", and it wants a whole address.
 *
 *   node scripts/test-stax-click.mjs
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadWith } from './lib/load-ts.mjs'

/** Where the link leads, and what was counted. */
async function click(listing, error = null) {
  const counted = []
  const admin = {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: listing, error }) }) }) }),
    rpc: async (name, args) => { counted.push([name, args.p_listing_id]); return { error: null } },
  }
  const { GET } = loadWith('app/api/studio-stax/click/[id]/route.ts', { '@/lib/supabase-admin': { getSupabaseAdmin: () => admin } }, { console: { warn() {} } })
  const res = await GET(new Request('https://socialmate.studio/api/studio-stax/click/one'), { params: Promise.resolve({ id: 'one' }) })
  return { status: res.status, to: res.headers.get('location'), counted }
}

test('a listing opens its own site, and the click is counted', async () => {
  assert.deepEqual(await click({ url: 'https://example.com/tool?a=1' }), { status: 302, to: 'https://example.com/tool?a=1', counted: [['increment_stax_click', 'one']] })
})

test('a listing that is gone, or could not be read, opens the directory and counts nothing', async () => {
  const directory = { status: 302, to: 'https://socialmate.studio/studio-stax', counted: [] }
  assert.deepEqual(await click(null), directory)
  assert.deepEqual(await click(null, { message: 'not an id' }), directory)
})
