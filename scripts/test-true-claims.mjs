#!/usr/bin/env node
/**
 * Sentences the app does not keep, so they don't come back.
 *
 * On Dec 24, 2026 the site said X costs $0.01 a post (X's list says 1.5 cents,
 * and 20 with a link), that we read engagement on every platform (Bluesky and
 * Mastodon only), that Smart Queue studies your past engagement (it uses the
 * usual good hours for each platform), and that hashtags cost 1 credit (5). About
 * 35 pages and 63 stored blog posts repeated one of them.
 *
 * Each rule carries sentences it must catch and near misses it must leave alone.
 *
 *   node scripts/test-true-claims.mjs
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const RULES = [
  {
    name: 'a price per X post (it changes on X’s side; say "X charges us for every post")',
    rx: /\$0[.,]01\d?\b/,
    bad: ['X charges us $0.01 per tweet on their API.', '$0.015/post'],
    fine: ['X charges us for every post sent through its API.', 'Our only cost is storage egress (~$0.09/GB).', 'some creators report $0.02 per 1,000 views'],
  },
  {
    name: 'engagement read from every platform (we read Bluesky and Mastodon)',
    rx: /(?:tracks?|includes?|shows?|reads?|pulls?)[^.\n]{0,50}(?:engagement|likes)[^.\n]{0,50}(?:across|on|from) (?:all|every|each)\b[^.\n]{0,25}platforms?/i,
    bad: ['SocialMate tracks engagement across all connected platforms.', 'SocialMate includes engagement analytics across all connected platforms'],
    fine: ['It shows likes, reposts and replies from Bluesky and Mastodon.', 'Post to all 8 platforms and track engagement there.'],
  },
  {
    name: 'our analytics called full, deep or covering every platform (we read likes from two)',
    rx: /socialmate: '✅ (?:Multi|Cross)-platform[^']*'[^}\n]*\}|SocialMate (?:does both|schedules (?:\+|and) analyzes|[^.\n]{0,80}\b(?:full|deep|advanced) (?:scheduling and )?analytics)|(?:LinkedIn|X|TikTok) scheduling and analytics\b/i,
    bad: ['SocialMate does both, plus seven more platforms.', 'SocialMate supports 8 platforms with full scheduling and analytics', 'One tool for LinkedIn scheduling and analytics'],
    fine: ['Shield App is a LinkedIn analytics tool.', 'SocialMate schedules 8 platforms, all free except X.'],
    // Only where the line is about analytics: "does both" and "Multi-platform" are true of posting.
    line: l => /analytics/i.test(l),
  },
  {
    name: 'Smart Queue learning from results (it uses the usual good hours)',
    rx: /Smart Queue[^.\n]{0,90}(?:optimal|past engagement|audience data|your audience|historical|learns)/i,
    bad: ['Smart Queue analyzes your past engagement to schedule.', 'Smart Queue auto-fills empty slots at optimal times.'],
    fine: ['Smart Queue gives your drafts open times at the usual good hours for each platform.'],
  },
  {
    name: 'Best Times reading your audience (it shows when your own posts go out)',
    rx: /Best Times?\b[^.\n]{0,80}(?:most engagement|average engagement|audience is (?:most )?(?:active|online)|based on your actual)/i,
    bad: ['Your Best Times page shows when your audience is most active.', 'The Best Times heatmap shows which hours got the most engagement'],
    fine: ['The Best Times page lists the usual good hours for each platform, beside when your own posts go out.'],
  },
  {
    name: 'an AI tool at 1 credit (the cheapest is 5: lib/ai-tool-costs.ts)',
    rx: /\b1 (?:AI )?credit\b/i,
    bad: ['12 suggestions. 1 credit.', 'uses 1 AI credit'],
    fine: ['5 credits', '101 credits'],
  },
  {
    name: 'a consistency score (there is none)',
    rx: /consistency scores?/i,
    bad: ['Posting streaks and consistency scores.'],
    fine: ['Consistency matters more than volume.'],
  },
  {
    name: 'the AI model’s version (it changes; say "Google Gemini")',
    rx: /Gemini \d/i,
    bad: ['Gemini 2.5 Flash reads their website.'],
    fine: ['Google Gemini reads their website.'],
  },
]

/** Where the words people read live. The changelog is dated history; comments aren't copy. */
function* copy() {
  for (const root of ['app', 'components', 'lib', 'messages']) {
    for (const entry of readdirSync(root, { recursive: true })) {
      const file = `${root}/${String(entry).replaceAll('\\', '/')}`
      if (!/\.(tsx?|json)$/.test(file) || /^lib\/(changelog|gemini|built-prs)\.ts$/.test(file)) continue
      const lines = readFileSync(file, 'utf8').split('\n')
      for (let i = 0; i < lines.length; i++) if (!/^\s*(?:\/\/|\*|\/\*|\{\/\*)/.test(lines[i])) yield [file, i + 1, lines[i].replace(/\s\/\/ .*$/, '')]
    }
  }
}

for (const r of RULES) {
  test(`the rule can tell: ${r.name}`, () => {
    for (const s of r.bad) assert.match(s, r.rx)
    for (const s of r.fine) assert.doesNotMatch(s, r.rx)
  })
}

test('no page, language file or post kept in code makes one of these claims', () => {
  const found = []
  let read = 0
  for (const [file, n, line] of copy()) {
    read++
    for (const r of RULES) if (r.rx.test(line) && (r.line?.(line) ?? true)) found.push(`${file}:${n} ${r.name}\n    ${line.trim().slice(0, 160)}`)
  }
  assert.ok(read > 100000, `read only ${read} lines: the walk missed most of the site`)
  assert.deepEqual(found, [], `\n${found.join('\n')}`)
})
