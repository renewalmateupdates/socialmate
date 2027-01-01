// The posts partners copy (lib/partner-kit.ts) say who pays them and only what is true.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { loadTs, repoRoot } from './lib/load-ts.mjs'

const { partnerPosts, monthlyFromPro } = loadTs(join(repoRoot, 'lib/partner-kit.ts'))
const { PLAN_POST_LIMITS, PLAN_TIKTOK_VIDEOS } = loadTs(join(repoRoot, 'lib/plan.ts'))
const LINK = 'https://socialmate.studio/?ref=abc123'
const posts = partnerPosts(LINK)

test('every post carries the link once and says it is a partner link', () => {
  for (const p of posts) {
    assert.equal(p.text.split(LINK).length, 2, p.id)
    assert.match(p.text, /partner link/i, p.id)
  }
})

test('the numbers are the plan\'s, and X and Instagram are never promised on Free', () => {
  const all = posts.map(p => p.text).join('\n')
  assert.ok(all.includes(`${PLAN_POST_LIMITS.free} posts a month`))
  assert.ok(all.includes(`${PLAN_TIKTOK_VIDEOS.free} scheduled TikToks`))
  assert.doesNotMatch(all, /unlimited|no sign-?up|no account|guarantee/i)
  for (const p of posts.filter(p => /Instagram|\bX\b/.test(p.text))) assert.match(p.text, /X needs Pro, and there's no Instagram yet/, p.id)
})

test('the short one fits Bluesky, whatever the link', () => {
  const short = partnerPosts(`https://socialmate.studio/?ref=${'x'.repeat(40)}`).find(p => p.id === 'short').text
  assert.ok(short.length <= 300, String(short.length))
})

test('the earnings line is worked out from the price and the rate', () => {
  assert.equal(monthlyFromPro(10, 8, 0.3), 24)
  assert.match(readFileSync(join(repoRoot, 'app/affiliates/page.tsx'), 'utf8'), /monthlyFromPro\(people, PLAN_PRICES\.pro\.monthly, BASE_RATE\)/)
})
