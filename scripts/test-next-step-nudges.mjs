/**
 * The two nudges from the Dec 14 read of active accounts: Studio offers
 * "Plan your next one" after a Post now, and /accounts suggests a second,
 * free platform to someone with exactly one connected.
 *   node scripts/test-next-step-nudges.mjs
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(read('lib/pair-platform.ts'), { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } })
const { pairSuggestion } = await import('data:text/javascript,' + encodeURIComponent(outputText))

test('one platform gets a free, live partner; zero or two get nothing', () => {
  assert.equal(pairSuggestion(['tiktok']).platform, 'youtube')
  assert.equal(pairSuggestion(['telegram', 'telegram']).platform, 'bluesky')
  assert.equal(pairSuggestion([]), null)
  assert.equal(pairSuggestion(['tiktok', 'youtube']), null)
  for (const p of ['tiktok', 'youtube', 'telegram', 'discord', 'bluesky', 'mastodon', 'linkedin', 'twitter']) {
    const s = pairSuggestion([p])
    assert.ok(s, p)
    assert.ok(!['twitter', 'instagram', 'facebook', 'threads', 'pinterest'].includes(s.platform), `${p} -> ${s.platform}`)
    assert.notEqual(s.platform, p)
  }
})

test('Studio offers to plan the next TikTok after a post, and /accounts shows the card', () => {
  const studio = read('app/tiktok/studio/TikTokStudioClient.tsx')
  assert.match(studio, /initialAt=\{slotTimeNextWeek\(\)\}/)
  assert.match(studio, /from="after_post"/)
  assert.match(read('app/api/tiktok/slots/route.ts'), /\.\.\.\(from \? \{ from \} : \{\}\)/)
  const acc = read('app/accounts/page.tsx')
  assert.match(acc, /pairSuggestion\(connectedPlatforms\)/)
  assert.match(acc, /handleConnect\(pair\.platform\)/)
  const analytics = read('lib/analytics.ts')
  for (const e of ['tiktok_next_plan_opened', 'pair_suggestion_clicked']) assert.ok(analytics.includes(`'${e}'`), e)
})
