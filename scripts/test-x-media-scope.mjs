#!/usr/bin/env node
/**
 * Tests for hasMediaScope in lib/publish/twitter.ts: posts with images to X
 * need the media.write scope, which accounts connected before Nov 2026 lack.
 *
 *   node scripts/test-x-media-scope.mjs
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadWith } from './lib/load-ts.mjs'

const { hasMediaScope } = loadWith('lib/publish/twitter.ts', {
  '@/lib/supabase-admin': { getSupabaseAdmin: () => { throw new Error('no db in tests') } },
})

test('the scope every account had before Nov 2026 cannot upload media', () => {
  assert.equal(hasMediaScope('tweet.read tweet.write users.read offline.access'), false)
})

test('a reconnected account can', () => {
  assert.equal(hasMediaScope('tweet.read tweet.write users.read offline.access media.write'), true)
  assert.equal(hasMediaScope('media.write tweet.write'), true)
})

test('nothing stored, or a look-alike, is not the permission', () => {
  assert.equal(hasMediaScope(null), false)
  assert.equal(hasMediaScope(undefined), false)
  assert.equal(hasMediaScope(''), false)
  assert.equal(hasMediaScope('media.writes tweet.write'), false)
})
