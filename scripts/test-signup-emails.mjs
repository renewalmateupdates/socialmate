#!/usr/bin/env node
/**
 * The sign-up emails quote the real prices and limits.
 *
 * Until Dec 5, 2026, the day-7 email told every new account that Pro was $5 a
 * month (it has been $8 since Aug 12) and that Pro had 200 X posts "instead of
 * 50" (it is 150, and Free has none). The day-3 email claimed most users build
 * three to four months of posts in one sitting, which nothing measured. The
 * site claims check read the file and missed the price, because the price sat
 * inside a <strong> tag.
 *
 *   node scripts/test-signup-emails.mjs
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'
import { plainText } from './lib/content-rules.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = readFileSync(join(root, 'lib/inngest.ts'), 'utf8')
const start = src.indexOf('export const onboardingSequence')
const end = src.indexOf('export const creditLowChecker')
const emails = src.slice(start, end)

test('the claims check reads through bold and other inline tags', () => {
  assert.equal(plainText('Pro is <strong style="color:#fff">$5/month</strong>.'), 'Pro is $5/month.')
  assert.equal(plainText('<span className="x">500 AI credits</span> a month'), '500 AI credits a month')
})

test('the sign-up sequence is found', () => {
  assert.ok(start > 0 && end > start)
})

test('no price is typed into the sign-up emails', () => {
  // "$99/month" is what competitors charge, not a SocialMate price.
  const typed = Array.from(plainText(emails).matchAll(/\$\d+(?:\.\d+)?\s?\/\s?(?:month|mo|year|yr)\b/g), m => m[0])
    .filter(p => p !== '$99/month')
  assert.deepEqual(typed, [])
})

test('no plan allowance is typed into the sign-up emails', () => {
  const typed = Array.from(plainText(emails).matchAll(/\b\d[\d,]*\s+(?:AI credits|credits|team seats|X\/Twitter posts|posts)\s?(?:\/|a |per )\s?(?:mo|month)/g), m => m[0])
  assert.deepEqual(typed, [])
  assert.match(emails, /PLAN_PRICES\.pro\.monthly/)
  assert.match(emails, /PLAN_X_POSTS\.pro/)
  assert.match(emails, /PLAN_SEATS\.pro/)
  assert.match(emails, /PLAN_AI_CREDITS\.free/)
})

test('no unmeasured claim about what most users do', () => {
  assert.doesNotMatch(emails, /Most users build/)
})
