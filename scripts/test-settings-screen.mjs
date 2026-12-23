#!/usr/bin/env node
/**
 * Settings shows real credit numbers, and links land where they say.
 *
 * Found Dec 5, 2026:
 * - Settings → Plan printed typed numbers: "100 / 100" for a Free account
 *   (Free gets 50), a bar that was always full, and a bank of 150 (lib/plan.ts
 *   says 75). The AI tools page printed the whole balance "/ 75", which read as
 *   25 already used.
 * - The "credits running low" notice linked ?tab=Credits, which doesn't exist,
 *   so it opened Profile. The welcome email's "Connect your first account"
 *   button and a SOMA "connect a platform" link went to Settings, which has no
 *   connect screen.
 *
 *   node scripts/test-settings-screen.mjs
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(root, p), 'utf8')

/** A typed "used / total" pair, such as '100 / 100' or '2,000 / 2,000'. */
const TYPED_PAIR = /['"`>]\s*\d[\d,]*\s*\/\s*\d[\d,]*\s*['"`<]/

test('the typed-pair rule sees one and lets a computed one through', () => {
  assert.match("{plan === 'free' ? '100 / 100' : '500 / 500'}", TYPED_PAIR)
  assert.doesNotMatch('`${monthlyCredits} / ${monthlyLimit}`', TYPED_PAIR)
})

test('Settings shows the account balance against the plan numbers', () => {
  const src = read('app/settings/page.tsx')
  assert.match(src, /monthlyCredits\.toLocaleString/)
  assert.match(src, /PLAN_AI_CREDITS\[plan\]/)
  // Monthly credits reset, they don't bank (Dec 8, 2026), so no bank size.
  assert.doesNotMatch(src, /PLAN_CREDIT_BANK/)
  assert.doesNotMatch(src, TYPED_PAIR)
})

test('the AI tools page shows the balance without a plan number as its total', () => {
  assert.doesNotMatch(read('app/ai-features/page.tsx'), /\{credits[^}]*\}[^\n]*\/ \{creditsTotal\}/)
})

// "?tab=Brand+Voice", "?tab=White Label" and "?tab=plan" are all read.
const TAB_LINK = /settings\?tab=([A-Za-z]+(?:(?:\+|%20)[A-Za-z]+| Label)?)/g
const settingsSrc = read('app/settings/page.tsx')
const TABS = Array.from(settingsSrc.match(/const ALL_TABS\s*=\s*\[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g), m => m[1].toLowerCase())

function sourceFiles() {
  const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'app', 'components', 'contexts', 'hooks', 'lib', 'messages'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return out.split(/\r?\n/).filter(f => /\.(tsx?|json)$/.test(f) && f !== 'lib/changelog.ts')
}

test('every link to a settings tab names a tab that exists', () => {
  assert.ok(TABS.includes('plan') && TABS.includes('white label'), TABS.join(','))
  const bad = []
  for (const file of sourceFiles()) {
    for (const m of read(file).matchAll(TAB_LINK)) {
      const tab = decodeURIComponent(m[1].replace(/\+/g, ' ')).toLowerCase()
      if (!TABS.includes(tab)) bad.push(`${file}: ${m[0]}`)
    }
  }
  assert.deepEqual(bad, [])
})

test('the old ?tab=Credits notices open the Plan tab', () => {
  assert.match(settingsSrc, /rawTab === 'credits' \? 'plan' : rawTab/)
})

test('"connect an account" buttons go to the Accounts page', () => {
  const inngest = read('lib/inngest.ts')
  assert.match(inngest, /href="\$\{appUrl\}\/accounts"[^>]*>\s*Connect your first account/)
  assert.doesNotMatch(read('app/soma/projects/new/page.tsx'), /href="\/settings[^"]*"[^>]*>\s*Connect/)
})

test('no page says monthly credits bank up to a number', () => {
  const files = ['app/pricing/page.tsx', ...['de','en','es','fr','ja','ko','pt','ru','zh'].map(l => `messages/${l}.json`)]
  for (const f of files) assert.doesNotMatch(read(f), /banks? up to|banking up to|bank \(up to|Free banks|max\. 75\)|最大75|최대 75/i, f)
})
