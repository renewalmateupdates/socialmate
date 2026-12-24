#!/usr/bin/env node
// Discord and Telegram pick the post's workspace, and a partial post with only
// retryable failures retries itself (Dec 15, 2026).
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = rel => readFileSync(join(root, rel), 'utf8')

test('publishToAll hands the workspace to Discord and Telegram', () => {
  const src = read('lib/publish/index.ts')
  assert.match(src, /publishToDiscord\(userId, content, destId, media, workspaceId\)/)
  assert.match(src, /publishToTelegram\([^\n]*, workspaceId\)/)
})

for (const f of ['lib/publish/discord.ts', 'lib/publish/telegram.ts']) {
  test(`${f}: the fallback channel belongs to the post's workspace`, () => {
    const src = read(f)
    const fb = src.slice(src.indexOf('fallbackQuery'))
    assert.match(fb, /eq\('workspace_id', workspaceId\)/)
    assert.match(fb, /is\('workspace_id', null\)/)
  })
}

test('telegram picks the bot by workspace when no account is named', () => {
  const src = read('lib/publish/telegram.ts')
  assert.match(src, /else acctQuery = workspaceId \? acctQuery\.eq\('workspace_id', workspaceId\) : acctQuery\.is\('workspace_id', null\)/)
})

test('a partial scheduled post with only retryable failures queues a retry', () => {
  const src = read('app/api/posts/publish/route.ts')
  assert.match(src, /someFailed && !allFailed && results\.filter\(r => !r\.success\)\.every\(r => r\.retryable\)/)
  assert.match(src, /name: 'post\/retry-failed'/)
  const ing = read('lib/inngest.ts')
  assert.match(ing, /event: 'post\/retry-failed'/)
  assert.match(ing, /post\.status !== 'partial'/)
  assert.match(ing, /attempt < RETRY_PARTIAL_MAX/)
  assert.match(read('app/api/inngest/route.ts'), /retryPartialPost/)
})

test('the Retry button and the automatic retry share one function that skips sent platforms', () => {
  assert.match(read('app/api/posts/[id]/retry/route.ts'), /retryFailedPlatforms\(/)
  const src = read('lib/publish/retry-failed.ts')
  assert.match(src, /filter\(\(p: string\) => !existing\[p\]\)/)
})
