#!/usr/bin/env node
/**
 * Kick go-live alerts (lib/kick.ts, Dec 18, 2026): slug parsing, the `kick:`
 * channel key, the webhook signature check against a real RSA key, and the
 * wiring that sends a Kick start through the same alert job as Twitch.
 *   node scripts/test-kick-alerts.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateKeyPairSync, createSign } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTs, repoRoot as root } from './lib/load-ts.mjs'

const read = p => readFileSync(join(root, p), 'utf8').replace(/\r\n/g, '\n')
const la = loadTs(join(root, 'lib/live-alerts.ts'))
const kick = loadTs(join(root, 'lib/kick.ts'))

test('Kick slugs from what people type', () => {
  assert.equal(la.normalizeKickSlug('xQc'), 'xqc')
  assert.equal(la.normalizeKickSlug('@some_one'), 'some_one')
  assert.equal(la.normalizeKickSlug('https://kick.com/Some-Streamer?x=1'), 'some-streamer')
  assert.equal(la.normalizeKickSlug('a'), null)
  assert.equal(la.normalizeKickSlug(42), null)
})

test('a Kick channel key never looks like a Twitch id', () => {
  const k = la.kickChannelKey('123')
  assert.equal(k, 'kick:123')
  assert.equal(la.isKickChannel(k), true)
  assert.equal(la.isKickChannel('123'), false)
  assert.equal(la.kickBroadcasterId(k), '123')
  assert.equal(la.channelUrl(k, 'me'), 'https://kick.com/me')
  assert.equal(la.channelUrl('123', 'me'), 'https://twitch.tv/me')
  assert.equal(la.serviceOf(k), 'kick')
})

test('Kick alerts default to a Kick message', () => {
  const t = la.validateTemplate('', la.DEFAULT_KICK_TEMPLATE)
  assert.equal(t.ok, true)
  assert.match(t.template, /live on Kick/)
  assert.match(la.validateTemplate('').template, /live on Twitch/)
})

test('the webhook signature check accepts Kick-signed messages only', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
  const id = '01JABCDEF', ts = '2026-12-18T20:00:00Z', body = '{"is_live":true}'
  const sig = createSign('RSA-SHA256').update(`${id}.${ts}.${body}`).sign(privateKey).toString('base64')
  assert.equal(kick.verifyWithKey(pem, { id, timestamp: ts, signature: sig }, body), true)
  assert.equal(kick.verifyWithKey(pem, { id, timestamp: ts, signature: sig }, '{"is_live":false}'), false)
  assert.equal(kick.verifyWithKey(pem, { id: 'other', timestamp: ts, signature: sig }, body), false)
  assert.equal(kick.verifyWithKey(pem, { id, timestamp: ts, signature: null }, body), false)
})

test('the public key is read whether Kick sends JSON or a raw PEM', () => {
  const pem = '-----BEGIN PUBLIC KEY-----\nAAA\n-----END PUBLIC KEY-----'
  assert.equal(kick.pemFromPublicKeyResponse(pem), pem)
  assert.equal(kick.pemFromPublicKeyResponse(JSON.stringify({ data: { public_key: pem } })), pem)
  assert.equal(kick.pemFromPublicKeyResponse('{"data":{}}'), null)
})

test('the webhook verifies first, alerts only on a start, and keys on the stream', () => {
  const r = read('app/api/kick/webhook/route.ts')
  assert.ok(r.indexOf('verifyKickMessage') < r.indexOf('JSON.parse'))
  assert.match(r, /if \(!body\.is_live/)
  assert.match(r, /kickChannelKey\(/)
  assert.match(r, /id: {3}`live-alert-\$\{streamId\}`/)
})

test('Kick goes through the same alert paths as Twitch', () => {
  assert.match(read('lib/live-alert-run.ts'), /isKickChannel\(twitchUserId\)/)
  assert.match(read('lib/inngest-live-alerts.ts'), /kickChannelInfo/)
  const create = read('app/api/live-alerts/route.ts')
  assert.match(create, /body\.service === 'kick'/)
  assert.match(create, /kickConfigured\(\)/)
  assert.match(read('app/live-alerts/page.tsx'), /kickReady &&/)
})
