#!/usr/bin/env node
/**
 * Tests that /signup says why it won't take a Google press, where the press was made,
 * and that a signed-in visitor is sent past the form.
 *
 * "Continue with Google" is refused until the Terms box is ticked. The message and the
 * box sat below the email fields, off the first screen of a phone, so a press did
 * nothing anyone could see: on Dec 3, 2026 two new accounts, already signed in and
 * back on /signup from a "Start free" button, pressed it 5 to 8 times in a row, and
 * one gave up. 16 accounts had done the same since late September.
 *
 *   node scripts/test-signup-terms.mjs
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const page = readFileSync(join(root, 'app/signup/page.tsx'), 'utf8')

test('a refused Google press shows its message and the box between that button and the divider', () => {
  const button = /Continue with Google\s*<\/button>/.exec(page)
  const divider = page.indexOf("t('signup.divider')")
  assert.ok(button && divider > button.index, 'the Google button still comes before the divider')

  const between = page.slice(button.index, divider)
  assert.match(between, /\{googleNeedsTos && \(/)
  assert.match(between, /<ErrorNote>[^<]*Continue with Google[^<]*<\/ErrorNote>/)
  assert.match(between, /<TosCheckbox checked=\{tosAccepted\} onChange=\{setTosAccepted\} \/>/)
})

test('the Google press is refused there, not with a message further down the page', () => {
  const handler = page.slice(page.indexOf('const handleGoogleSignup'), page.indexOf('const passwordStrength'))
  assert.match(handler, /if \(!tosAccepted\) \{\s*setGoogleNeedsTos\(true\)[\s\S]*?return\s*\}/)
  assert.doesNotMatch(handler, /setError\('Accept/, 'the shared error line is below the fold on a phone')
})

test('the box is scrolled into view, since the cookie bar can cover it on a short phone', () => {
  const handler = page.slice(page.indexOf('const handleGoogleSignup'), page.indexOf('const passwordStrength'))
  assert.match(handler, /googleTosRef\.current\?\.scrollIntoView\(\{ block: 'nearest'/)
  const block = page.slice(page.indexOf('{googleNeedsTos && ('), page.indexOf("t('signup.divider')"))
  assert.match(block, /<div ref=\{googleTosRef\} className="[^"]*scroll-mb-\d+/)
})

test('someone already signed in is sent on, to a path on this site', () => {
  assert.match(page, /supabase\.auth\.getUser\(\)[\s\S]{0,300}router\.replace\(safeRedirectPath\(redirectTo\) \?\? '\/dashboard'\)/)
})
