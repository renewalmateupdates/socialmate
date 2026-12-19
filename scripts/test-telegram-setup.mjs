#!/usr/bin/env node
/**
 * The guided Telegram setup (Dec 18, 2026): three steps with a check after
 * each, and every refusal recorded with a code.
 *
 *   node scripts/test-telegram-setup.mjs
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
const { outputText } = ts.transpileModule(read('lib/telegram-setup.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
const { looksLikeBotToken, extractBotToken, addToChannelLink, addToGroupLink, failCode } = mod.exports

const TOKEN = '123456789:AAFakeTokenForTestsOnly_abcdefghij12'

test('a token is recognized, a near miss is not', () => {
  assert.equal(looksLikeBotToken(TOKEN), true)
  assert.equal(looksLikeBotToken(`  ${TOKEN}  `), true)
  assert.equal(looksLikeBotToken('123456789:short'), false)
  assert.equal(looksLikeBotToken('@mybot'), false)
  assert.equal(looksLikeBotToken(''), false)
})

test('the whole BotFather message is reduced to its token', () => {
  const msg = `Done! Congratulations on your new bot.\nUse this token to access the HTTP API:\n${TOKEN}\nKeep your token secure`
  assert.equal(extractBotToken(msg), TOKEN)
  assert.equal(extractBotToken('not a token'), 'not a token')
})

test('the add-to links ask Telegram for posting rights', () => {
  assert.equal(addToChannelLink('@my_bot'), 'https://t.me/my_bot?startchannel&admin=post_messages')
  assert.equal(addToGroupLink('my_bot'), 'https://t.me/my_bot?startgroup&admin=post_messages')
})

test('only known codes reach an event', () => {
  assert.equal(failCode('not_admin'), 'not_admin')
  assert.equal(failCode('Invalid bot token'), 'unknown')
  assert.equal(failCode(undefined), 'unknown')
})

test('the route answers a token-only check before saving anything', () => {
  const route = read('app/api/accounts/telegram/connect/route.ts')
  const check = route.indexOf("body.check === 'token'")
  assert.ok(check > 0, 'token-only check missing')
  assert.ok(check < route.indexOf('.insert('), 'the check must come before any insert')
  assert.ok(check < route.indexOf('checkReconnect('), 'the check must come before claiming the bot')
  for (const code of ['empty_token', 'invalid_token', 'unreachable', 'bot_taken', 'bot_cooldown', 'bad_chat_format', 'save_failed']) {
    assert.ok(route.includes(`code: '${code}'`), `route never answers ${code}`)
  }
})

test('the modal records each refusal with its code and step', () => {
  const modal = read('components/TelegramConnectModal.tsx')
  assert.match(modal, /track\('connect_failed', \{ platform: 'telegram', reason: code, step: atStep \}\)/)
  assert.match(modal, /check: 'token'/)
  assert.match(modal, /addToChannelLink\(/)
})
