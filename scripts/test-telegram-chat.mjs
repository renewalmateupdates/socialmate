#!/usr/bin/env node
/**
 * The channel a Telegram bot posts into (Dec 3, 2026).
 *
 * Connecting Telegram saved only the bot, so setup called it connected and
 * "scheduled" a first post that could only fail: there was no channel. The
 * connect form takes the channel now, checks the bot can post there, and saves
 * it as a destination.
 *
 *   node scripts/test-telegram-chat.mjs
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

const { outputText } = ts.transpileModule(read('lib/telegram-chat.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', outputText)(mod, mod.exports, require)
const { normalizeTelegramChat, botCanPost, addedChats, chatFormatProblem, isTheBotItself } = mod.exports

test('what people type becomes a chat_id Telegram takes', () => {
  for (const typed of ['@mychannel', 'mychannel', ' https://t.me/mychannel ', 't.me/mychannel/', 'telegram.me/s/mychannel']) {
    assert.equal(normalizeTelegramChat(typed), '@mychannel', typed)
  }
  assert.equal(normalizeTelegramChat('-1001234567890'), '-1001234567890')
  assert.equal(normalizeTelegramChat('123456789'), '123456789')
  for (const typed of ['', '   ', 'My Channel', '@abc', 'https://t.me/+AbCdEf123', 'https://example.com/mychannel', '123abc']) {
    assert.equal(normalizeTelegramChat(typed), null, JSON.stringify(typed))
  }
})

test('the bot has to be able to post where it was pointed', () => {
  assert.equal(botCanPost('channel', { status: 'administrator', can_post_messages: true }), true)
  assert.equal(botCanPost('channel', { status: 'creator' }), true)
  assert.equal(botCanPost('channel', { status: 'administrator', can_post_messages: false }), false)
  assert.equal(botCanPost('channel', { status: 'member' }), false)
  assert.equal(botCanPost('channel', null), false, 'Telegram will not say for a channel the bot does not run')
  assert.equal(botCanPost('supergroup', { status: 'member' }), true)
  assert.equal(botCanPost('group', { status: 'restricted', can_send_messages: false }), false)
  assert.equal(botCanPost('group', { status: 'left' }), false)
  assert.equal(botCanPost('group', { status: 'kicked' }), false)
  assert.equal(botCanPost('private', null), true)
})

test('the connect route checks the channel before saving, and saves it in the same scope', () => {
  const route = read('app/api/accounts/telegram/connect/route.ts')
  const check = route.indexOf('await checkChat(')
  assert.ok(check > 0 && check < route.indexOf('access_token: botToken'), 'a bad channel changes nothing')
  assert.match(route, /normalizeTelegramChat\(typedChat\)/)
  assert.match(route, /AbortSignal\.timeout\(/, 'a person is waiting on Telegram')
  const insert = route.slice(route.indexOf("from('post_destinations').insert("))
  assert.match(insert.slice(0, 300), /destination_id: chatId[\s\S]*workspace_id:\s*workspaceId \?\? null/)
  const form = read('components/TelegramConnectModal.tsx')
  assert.match(form, /chat: target/)
  assert.match(form, /autoCapitalize="none"/)
  assert.match(form, /z-\[60\]/, 'above the cookie bar')
})

test('a channel added on the Destinations page belongs to the open workspace', () => {
  const page = read('app/accounts/destinations/page.tsx')
  const insert = page.slice(page.indexOf('.insert({'), page.indexOf('.select()'))
  assert.match(insert, /workspace_id: activeWorkspace && !activeWorkspace\.is_personal \? activeWorkspace\.id : null/)
})

test('the Destinations page saves Telegram through the checked route', () => {
  const page = read('app/accounts/destinations/page.tsx')
  const route = read('app/api/accounts/telegram/destination/route.ts')
  assert.match(page, /\/api\/accounts\/telegram\/destination/)
  assert.ok(page.indexOf("platform === 'telegram'") < page.indexOf(".from('post_destinations')\r\n      .insert") || page.indexOf("platform === 'telegram'") < page.lastIndexOf('.insert('), 'telegram returns before the direct insert')
  assert.match(route, /normalizeTelegramChat/)
  assert.match(route, /checkChat\(/)
  assert.ok(route.indexOf('checkChat(') < route.indexOf('.insert('), 'checked before saving')
  assert.match(read('app/api/accounts/telegram/connect/route.ts'), /from '@\/lib\/telegram-chat-check'/)
})

test('the connect form asks for the channel and links BotFather, on the computer too', () => {
  const form = read('components/TelegramConnectModal.tsx')
  const submit = form.slice(form.indexOf('async function connect'))
  assert.match(submit.slice(0, submit.indexOf('fetch(')), /if \(!target\)/, 'no channel, no connect: posts would have nowhere to go')
  assert.doesNotMatch(form, /\(optional\)/)
  assert.match(form, /href="https:\/\/t\.me\/BotFather"/)
  assert.match(form, /href="https:\/\/web\.telegram\.org\/k\/#@BotFather"/)
})

const added = (id, type, title, status = 'administrator') => ({ my_chat_member: { chat: { id, type, title }, new_chat_member: { status } } })

test('the channels a bot was added to come from Telegram, newest first', () => {
  assert.deepEqual(addedChats([
    added(-1001, 'channel', 'First'),
    { message: { chat: { id: 5, type: 'private' }, text: 'hi' } },
    added(7, 'private', undefined, 'member'),
    added(-1002, 'supergroup', 'Second', 'member'),
  ]), [{ id: '-1002', title: 'Second', type: 'supergroup' }, { id: '-1001', title: 'First', type: 'channel' }])
  assert.deepEqual(addedChats([added(-1001, 'channel', 'A'), added(-1001, 'channel', 'A', 'left')]), [], 'removed again')
  assert.deepEqual(addedChats([added(-1001, 'channel', 'A', 'kicked'), added(-1001, 'channel', 'A')]).length, 1, 'added back')
  assert.deepEqual(addedChats([added(-9, 'group', 'Old'), { message: { chat: { id: -9 }, migrate_to_chat_id: -1009 } }, added(-1009, 'supergroup', 'New')]).map(c => c.id), ['-1009'])
  for (const junk of [undefined, null, {}, [null], [{}], [{ my_chat_member: {} }]]) assert.deepEqual(addedChats(junk), [])
  assert.equal(normalizeTelegramChat(addedChats([added(-1001234567890, 'channel', 'P')])[0].id), '-1001234567890', 'the connect route takes the id as is')
})

test('looking for channels changes nothing in the bot, and nothing is saved', () => {
  const lib = read('lib/telegram-chat-check.ts')
  assert.match(lib, /\/getUpdates`/, 'no offset (marks as read) and no allowed_updates (changes the bot)')
  assert.doesNotMatch(lib, /deleteWebhook/)
  const route = read('app/api/accounts/telegram/connect/route.ts')
  const look = route.indexOf("body.check === 'chats'")
  assert.ok(look > 0 && look < route.indexOf('checkReconnect(') && look < route.indexOf('.insert('))
})

test('a copied post link gives the channel, private or public', () => {
  for (const typed of ['https://t.me/c/1234567890/5', 't.me/c/1234567890/12/5', 'https://t.me/c/1234567890/5?single', 'https://web.telegram.org/a/#-1001234567890', 'https://web.telegram.org/k/#-1234567890']) {
    assert.equal(normalizeTelegramChat(typed), '-1001234567890', typed)
  }
  for (const typed of ['https://t.me/mychannel/42', 't.me/mychannel/42?single', 'https://web.telegram.org/k/#@mychannel']) {
    assert.equal(normalizeTelegramChat(typed), '@mychannel', typed)
  }
})

test("the bot's own address is not a channel", () => {
  assert.equal(isTheBotItself({ id: 77, type: 'private' }, 77), true)
  assert.equal(isTheBotItself({ id: 78, type: 'private' }, 77), false, 'a person who started the bot can get posts')
  assert.equal(isTheBotItself({ id: -10077, type: 'channel' }, 77), false)
  const check = read('lib/telegram-chat-check.ts')
  assert.ok(check.indexOf('isTheBotItself(chat.result, botId)') < check.indexOf("if (type !== 'private')"), 'asked before private chats are let through')
})

test('a refused address says what it was', () => {
  assert.match(chatFormatProblem('https://t.me/+AbCdEf'), /invite link/)
  assert.match(chatFormatProblem('My Channel'), /title/)
  assert.match(chatFormatProblem('123456789:AAFakeTokenForTestsOnly_abcdefghij12'), /token/)
  assert.match(chatFormatProblem('x'), /Copy Link/)
})
