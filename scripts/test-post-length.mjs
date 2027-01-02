// The post route refuses text a picked platform's publisher would refuse,
// before the post is saved (Dec 10, 2026). Run: node scripts/test-post-length.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const src = fs.readFileSync('lib/post-length.ts', 'utf8')
const limits = Object.fromEntries([...src.matchAll(/^\s+(\w+):\s+(\d+),$/gm)].map(m => [m[1], Number(m[2])]))

test('limits match what each platform takes', () => {
  assert.deepEqual(limits, {
    telegram: 4096, discord: 2000, linkedin: 3000, mastodon: 500,
    threads: 500, instagram: 2200, facebook: 63206, pinterest: 500, instagram_reminder: 2200,
  })
})

test('every publisher that refuses long text reads its limit from lib/post-length.ts', () => {
  // The reminder has no publisher: the person posts it (lib/reminder.ts).
  for (const p of Object.keys(limits).filter(k => k !== 'instagram_reminder')) {
    const pub = fs.readFileSync(`lib/publish/${p}.ts`, 'utf8')
    assert.match(pub, new RegExp(`PLATFORM_TEXT_LIMITS\\.${p}\\b`), `${p} publisher has its own number`)
  }
})

test('the post route checks length before saving', () => {
  const route = fs.readFileSync('app/api/posts/create/route.ts', 'utf8')
  const check = route.indexOf('textTooLongMessage(content, platforms)')
  assert.ok(check > 0, 'no length check in /api/posts/create')
  assert.ok(check < route.indexOf(".from('posts')"), 'length is checked after a write')
})
