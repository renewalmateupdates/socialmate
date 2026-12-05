#!/usr/bin/env node
/**
 * The credit numbers on screen come from the account and from lib/plan.ts.
 *
 * Until Dec 5, 2026, Settings → Plan printed typed numbers: "100 / 100" for a
 * Free account (Free gets 50), a bar that was always full, and a bank of 150
 * (lib/plan.ts says 75). The AI tools page printed the whole balance "/ 75",
 * which read as if 25 were already used.
 *
 *   node scripts/test-credit-display.mjs
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(root, p), 'utf8')

/** A typed "used / total" pair, such as '100 / 100' or '2,000 / 2,000'. */
const TYPED_PAIR = /['"`>]\s*\d[\d,]*\s*\/\s*\d[\d,]*\s*['"`<]/

test('the rule sees a typed pair and lets a computed one through', () => {
  assert.match("{plan === 'free' ? '100 / 100' : '500 / 500'}", TYPED_PAIR)
  assert.doesNotMatch('`${monthlyCredits} / ${monthlyLimit}`', TYPED_PAIR)
})

test('Settings shows the account balance against the plan numbers', () => {
  const src = read('app/settings/page.tsx')
  assert.match(src, /monthlyCredits\.toLocaleString/)
  assert.match(src, /PLAN_AI_CREDITS\[plan\]/)
  assert.match(src, /PLAN_CREDIT_BANK\[plan\]/)
  assert.doesNotMatch(src, TYPED_PAIR)
})

test('the AI tools page shows the balance without a plan number as its total', () => {
  assert.doesNotMatch(read('app/ai-features/page.tsx'), /\{credits[^}]*\}[^\n]*\/ \{creditsTotal\}/)
})
