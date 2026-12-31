#!/usr/bin/env node
/**
 * No comparison page may say a competitor lacks a network its own site lists
 * (scripts/competitor-platforms.json), and none may say only SocialMate does something.
 *
 *   node scripts/test-competitor-platforms.mjs
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = rel => readFileSync(join(root, rel), 'utf8')
const NAMES = ['Bluesky', 'Mastodon', 'Telegram', 'Discord']
const { competitors } = JSON.parse(read('scripts/competitor-platforms.json'))

/** Sentences and rows that say the competitor doesn't have one of the networks it has. */
export function wrongClaims(text, has) {
  const wrong = []
  for (const line of text.split('\n').filter(l => !l.trim().startsWith('//'))) {
    const row = /feature: ['"]([^'"]+)['"],\s*\w+:\s*['"`]([^'"`]*)/.exec(line)
    if (row) {
      const named = NAMES.filter(n => row[1].includes(n))
      if (/^(❌|Not listed|No\b)/.test(row[2]) && named.some(n => has.includes(n))) wrong.push(line.trim())
      continue
    }
    for (const part of line.split(/(?<=[.!?])\s+/)) {
      const no = /(❌[^<'"]*|\bno (?=(?:Discord|Telegram|Mastodon|Bluesky))|doesn(?:'|&apos;|&#39;|\\')t (?:support|cover|list|post to)|does not (?:support|cover|list|post to|currently)|not supported by|none of which|skips )([^.<]*)/i.exec(part)
      if (no && NAMES.some(n => has.includes(n) && no[0].includes(n))) wrong.push(part.trim().slice(0, 160))
    }
  }
  return wrong
}

test('the reader finds the claims that were wrong, and leaves true ones alone', () => {
  assert.equal(wrongClaims(`{ feature: 'Bluesky support', x: '❌', socialmate: '✅' },`, ['Bluesky']).length, 1)
  assert.equal(wrongClaims('<li>❌ No Discord, Telegram, Mastodon, Bluesky</li>', ['Bluesky']).length, 1)
  assert.equal(wrongClaims("a: 'X does not support Bluesky or Discord.'", ['Bluesky']).length, 1)
  for (const fine of [`{ feature: 'Discord support', x: '❌', socialmate: '✅' },`, '<li>❌ Doesn&apos;t list Discord or Telegram</li>', "a: 'X posts to Bluesky. Discord is not on its list.'"]) assert.deepEqual(wrongClaims(fine, ['Bluesky']), [])
})

test('no page says a competitor lacks a network it has', () => {
  const wrong = []
  const index = read('app/vs/page.tsx').split(/\n  \{/)
  for (const [slug, { has }] of Object.entries(competitors)) {
    for (const f of ['page.tsx', 'layout.tsx']) {
      const rel = `app/vs/${slug}/${f}`
      if (existsSync(join(root, rel))) for (const w of wrongClaims(read(rel), has)) wrong.push(`${rel}: ${w}`)
    }
    const card = index.find(c => c.includes(`'${slug}'`))
    if (card) for (const w of wrongClaims(card, has)) wrong.push(`app/vs/page.tsx (${slug}): ${w}`)
  }
  assert.deepEqual(wrong, [])
})

test('nothing is called unique to SocialMate', () => {
  const claims = /unique(?:ly)? (?:to SocialMate|among|in the market)|SocialMate(?:-| )exclusive|no other tool offers|(?:is|as) the only (?:tool|scheduler|scheduling tool) that/i
  const found = readdirSync(join(root, 'app/vs')).flatMap(d => (existsSync(join(root, `app/vs/${d}/page.tsx`)) ? [`app/vs/${d}/page.tsx`] : [])).filter(f => claims.test(read(f)))
  assert.deepEqual(found, [])
})
