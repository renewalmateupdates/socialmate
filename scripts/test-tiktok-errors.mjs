#!/usr/bin/env node
/**
 * What TikTok Studio and scheduled sends tell a creator when TikTok refuses a
 * video (friendlyTiktokError in lib/tiktok-scheduled.ts).
 *
 * Until Nov 29, 2026, Studio's Post now and Send to drafts showed TikTok's raw
 * text. A creator with 5 drafts waiting got "[spam_risk_too_many_pending_share]
 * spam_risk_too_many_pending_share" and pressed Send to drafts 5 more times in
 * 4 minutes. TikTok's docs: "There may be at most 5 pending shares within any
 * 24-hour period."
 *
 *   node scripts/test-tiktok-errors.mjs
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

// lib/tiktok-scheduled.ts has no imports.
const mod = { exports: {} }
new Function('module', 'exports', 'require', ts.transpileModule(read('lib/tiktok-scheduled.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
}).outputText)(mod, mod.exports, require)
const { friendlyTiktokError } = mod.exports

const KNOWN = [
  'privacy_level_option_mismatch',
  'spam_risk_too_many_pending_share',
  'spam_risk_too_many_posts',
  'spam_risk_user_banned_from_posting',
  'rate_limit_exceeded',
  'access_token_invalid',
  'scope_not_authorized',
]

test('the 5-drafts limit is named, with the way through', () => {
  const now = friendlyTiktokError('spam_risk_too_many_pending_share', 'spam_risk_too_many_pending_share', 'now')
  assert.match(now, /at most 5 videos/)
  assert.match(now, /24 hours/)
  assert.match(now, /post the ones waiting in your inbox, then try again\.$/)
  assert.doesNotMatch(now, /spam_risk|\[/, 'no raw code')
  assert.doesNotMatch(now, /delete/, "TikTok's docs don't say deleting one frees a place")

  const scheduled = friendlyTiktokError('spam_risk_too_many_pending_share', '')
  assert.match(scheduled, /then schedule this one again\.$/)
})

test('Post now never tells a creator to schedule, and no known code shows raw', () => {
  for (const code of KNOWN) {
    const text = friendlyTiktokError(code, code, 'now')
    assert.doesNotMatch(text, /schedul/i, code)
    assert.ok(!text.includes(code), `${code} is in its own message`)
  }
  assert.match(friendlyTiktokError('rate_limit_exceeded', '', 'now'), /6 tries a minute/)
  assert.match(friendlyTiktokError('spam_risk_too_many_posts', '', 'now'), /Try again tomorrow/)
  assert.match(friendlyTiktokError('access_token_invalid', '', 'now'), /Reconnect TikTok on the Accounts page, then try again\.$/)
})

test('scheduled sends keep their wording', () => {
  assert.equal(
    friendlyTiktokError('spam_risk_too_many_posts', ''),
    'Your TikTok account hit the daily limit for posts from apps. Schedule this one again for tomorrow.',
  )
  assert.equal(
    friendlyTiktokError('access_token_invalid', ''),
    'Your TikTok connection has expired or is missing a permission. Reconnect TikTok on the Accounts page, then schedule this one again.',
  )
  assert.equal(
    friendlyTiktokError('privacy_level_option_mismatch', ''),
    'The audience you picked is no longer available on your TikTok account.',
  )
})

test('an unknown code shows TikTok\'s message once', () => {
  assert.equal(friendlyTiktokError('some_new_code', 'some_new_code', 'now'), 'TikTok refused the post (some_new_code).')
  assert.equal(friendlyTiktokError('some_new_code', '', 'now'), 'TikTok refused the post (some_new_code).')
  assert.equal(friendlyTiktokError('some_new_code', 'Video too long', 'now'), 'TikTok refused the post: Video too long')
})

test('wiring: Studio gets the friendly text, and the drafts screen says where to finish', () => {
  const init = read('app/api/tiktok/init-upload/route.ts')
  assert.match(init, /import \{ friendlyTiktokError \} from '@\/lib\/tiktok-scheduled'/)
  assert.match(init, /error: friendlyTiktokError\(errCode, errMsg, 'now'\), code: errCode/)
  assert.doesNotMatch(init, /`\[\$\{errCode\}\] \$\{errMsg\}`/, 'the raw "[code] message" is gone')

  // TikTok asks apps to tell creators to finish from the inbox notification.
  const studio = read('app/tiktok/studio/TikTokStudioClient.tsx')
  assert.match(studio, /tap the notification in your inbox to finish it/)
  assert.match(studio, /at most 5 unposted videos from apps in any 24 hours/)
})
