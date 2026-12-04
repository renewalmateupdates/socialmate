#!/usr/bin/env node
/**
 * Tests for the connect windows on /accounts and setup.
 *
 * Dec 4, 2026, from the sign-up pass: on a phone the cookie bar (z-50) covered
 * the Bluesky and Mastodon windows' buttons, a phone keyboard capitalized
 * handles, and a pasted Mastodon profile link failed as "instance unreachable"
 * although the window says to find the instance in your profile URL. Free
 * accounts also saw an X row reading "0 / 0".
 *
 *   node scripts/test-connect-screens.mjs
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(join(root, 'package.json'))
const ts = require('typescript')
const read = p => readFileSync(join(root, p), 'utf8')

function load(rel) {
  const { outputText } = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
  return mod.exports
}

test('a Mastodon instance can be typed as a name, a profile link or a handle', () => {
  const { cleanMastodonInstance } = load('lib/mastodon-instance.ts')
  for (const typed of [
    'mastodon.social',
    ' Mastodon.Social ',
    'https://mastodon.social',
    'Https://mastodon.social/',
    'https://mastodon.social/@joe',
    'mastodon.social/@joe?x=1',
    '@joe@mastodon.social',
    'joe@mastodon.social',
  ]) {
    assert.equal(cleanMastodonInstance(typed), 'mastodon.social', typed)
  }
  assert.equal(cleanMastodonInstance('   '), '')
  // The window and the route clean it the same way.
  assert.match(read('components/MastodonConnectModal.tsx'), /cleanMastodonInstance\(instance\)/)
  assert.match(read('app/api/accounts/mastodon/connect/route.ts'), /cleanMastodonInstance\(rawInstance \?\? ''\)/)
})

test('the connect windows sit above the cookie bar and scroll', () => {
  const banner = read('components/CookieBanner.tsx')
  assert.match(banner, /z-50/, 'the cookie bar is z-50, so the windows must be higher')
  for (const file of ['components/BlueskyConnectModal.tsx', 'components/MastodonConnectModal.tsx', 'components/TelegramConnectModal.tsx']) {
    const modal = read(file)
    assert.match(modal, /fixed inset-0 [^"]*z-\[60\]/, `${file} is above the cookie bar`)
    assert.match(modal, /max-h-\[90dvh\] overflow-y-auto/, `${file} scrolls on a short screen`)
  }
  assert.match(read('app/accounts/page.tsx'), /showDiscordModal && \(\s*<div className="fixed inset-0 [^"]*z-\[60\]/)
})

test('phone keyboards leave handles and server names as typed', () => {
  for (const file of ['components/BlueskyConnectModal.tsx', 'components/MastodonConnectModal.tsx', 'components/TelegramConnectModal.tsx']) {
    const modal = read(file)
    assert.match(modal, /autoCapitalize="none"/, file)
    assert.match(modal, /autoCorrect="off"/, file)
  }
})

test('a Free account sees no "0 / 0" X row on /accounts', () => {
  const page = read('app/accounts/page.tsx')
  assert.match(page, /account\.platform === 'twitter' && twitterQuota && twitterQuota\.limit > 0 && !isConfirming/)
  assert.match(page, /twitterQuota\?\.limit === 0 && \(twitterQuota\.boosterBalance \?\? 0\) > 0/)
})
